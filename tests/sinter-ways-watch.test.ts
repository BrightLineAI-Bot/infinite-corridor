// Sinter, the Machine Queen's capital, phase 3a (docs/machine-homeworld-story.md Act II): the three ways in opening as recorded (the
// Kiln Pass, the culvert, the line from the tall pylon), the districts walkable edge to edge once entered (never the Great Kiln, the
// Saggars or out over the Seam Wall), patrols with near circles and cones that never look up, a district's alarm with capped
// reinforcements that ebbs once the Wayfarer is unseen (never a fail state), the Likeness's shrink and the checkpoint it passes, the
// fouled slip's halving, the Pylons keeping the bells in one district, and the Unfinished's underways.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { freshSave, migrateSave, normalizeCompassFollow } from '../src/types.ts';
import { Game, sectionTerrain, walkerTerrainSteps } from '../src/game.ts';
import { LETHAL_KINDS } from '../src/landscape.ts';
import { THRALL } from '../src/machine-thralls.ts';
import { updatePackMonster } from '../src/monster-pack.ts';
import { createCombatant } from '../src/combat.ts';
import { homeworldCentre, capitalFootprint, wallSides, HOMEWORLD_WALKABLE, HOMEWORLD_BLOCKED } from '../src/machine-homeworld.ts';
import { ensureCalcine, beginCalcine, advanceTithe, offerSlipPits, advanceSlip, offerSignalPylons, advancePylons, offerTollhouse, advanceToll, offerSeconds, advanceSeconds, offerPatternStore, calcineLeads, calcineTarget, sinterOpen, sinterTarget } from '../src/calcine.ts';
import { SINTER, SINTER_DISTRICTS, OPPOSITE, sinterDistrict, walkableDistrict, sinterStep, underwaySection } from '../src/sinter.ts';
import { sinterSees, scaleWatch, alarmLevel, raiseAlarm, holdAlarm, reinforcementCap } from '../src/sinter-watch.ts';
import { calcineAct, calcineTick } from '../src/calcine-run.ts';
import { enterSinter } from '../src/sinter-run.ts';
import { drawSinterWatch, drawCalcineObject } from '../src/calcine-render.ts';
import { grantSkin, wearSkin } from '../src/cosmetics.ts';

const W = 32, idx = (x, y) => y * W + x, N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const SEEDS = Array.from({ length: 40 }, (_, i) => `CAL-${i}`);
const DONE = { slip: [offerSlipPits, advanceSlip], pylons: [offerSignalPylons, advancePylons], toll: [offerTollhouse, advanceToll], seconds: [offerSeconds, advanceSeconds] };
const journey = (seed, quests = ['slip', 'pylons', 'toll', 'seconds']) => { const s = Object.assign(freshSave(), { seed }); beginCalcine(s, 'wander'); for (const st of ['cages', 'sluice', 'sneak', 'done']) advanceTithe(s, st); for (const q of quests) { DONE[q][0](s, 'dorcas'); DONE[q][1](s, 'done'); } ensureCalcine(s); return s; };
const game = (seed, quests) => { const s = journey(seed, quests), g = new Game(s, 0); return { g, s, c: s.calcine }; };
const goTo = (g, rx, ry) => { g.snapshotArea(); g.rx = rx; g.ry = ry; g.loadArea('overworld', false); return g; };
const obj = (g, id) => g.map.objects.find((o) => o.id === id);
const open = (t) => !!t && !t.blocked && !LETHAL_KINDS.has(t.kind);
const walk = (m, from) => { const go = new Uint8Array(1024), q = [idx(from.x, from.y)]; if (!open(m.tiles[q[0]])) return go; go[q[0]] = 1;
  for (let h = 0; h < q.length; h++) { const i = q[h], x = i % W, y = (i - x) / W; for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy, j = idx(nx, ny); if (nx < 0 || ny < 0 || nx >= W || ny >= W || go[j] || !open(m.tiles[j])) continue; if (Math.abs((m.tiles[j].elev || 0) - (m.tiles[i].elev || 0)) > 1) continue; go[j] = 1; q.push(j); } }
  return go; };
const BANNED = /sea|pit|hole|void|abyss|lava|magma|cinder|ember|water|pool|river|gate|sky|star/i;
const tick = (g, n = 1, step = .25) => { for (let i = 0; i < n; i++) { g.save.playSeconds = (Number(g.save.playSeconds) || 0) + step; calcineTick(g, step, 0); } };
// Into the city at a way and stood there (the way's own object, as the Wayfarer uses it).
function inBy(g, c, way) {
  const e = c.sinter.entries[way]; goTo(g, e.outer.rx, e.outer.ry);
  const o = way === 'roofs' ? obj(g, 'calcine:line') : obj(g, `sinter:way:${way}`);
  return { o, r: o ? calcineAct(g, o, way === 'roofs' ? 'ride' : 'enter') : null };
}

test('ensureCalcine: Sinter stays shut until a way is recorded; then its layout and each way\'s crossing are pinned; junk normalised, unknown fields kept, additive', () => {
  const none = journey('CAL-2', []); assert.equal(sinterOpen(none.calcine), false); assert.equal(none.calcine.sinter.layout, null); assert.deepEqual(none.calcine.sinter.entries, { gate: null, culvert: null, roofs: null });
  assert.deepEqual(Object.keys(freshSave()).sort(), Object.keys(migrateSave(freshSave())).sort());
  const s = journey('CAL-2', ['toll']), c = s.calcine, e = c.sinter.entries.gate; assert.ok(sinterOpen(c)); assert.equal(c.sinter.layout, SINTER.layout); assert.ok(e && !c.sinter.entries.culvert && !c.sinter.entries.roofs);
  const pinned = JSON.stringify(e); offerSlipPits(s, 'wick'); advanceSlip(s, 'done'); ensureCalcine(s);
  assert.equal(JSON.stringify(c.sinter.entries.gate), pinned, 'a crossing never moves'); assert.ok(c.sinter.entries.culvert);
  c.sinter.mine = 7; c.sinter.alarm = { gate: { level: 9, at: -4 }, nowhere: { level: 1 }, kept: { level: 'x' } }; c.sinter.entered = 'yes'; c.sinter.rf = -3; c.sinter.entries.gate.out = { x: 4.4, y: 'n' };
  const m = migrateSave(JSON.parse(JSON.stringify(s))).calcine.sinter;
  assert.equal(m.mine, 7, 'unknown fields kept'); assert.deepEqual(m.alarm, { gate: { level: SINTER.alarm.max, at: 0 } }); assert.equal(m.entered, false); assert.equal(m.rf, 0); assert.equal(m.entries.gate.out, null);
  assert.equal(JSON.stringify({ ...m.entries.gate, out: null }), JSON.stringify({ ...JSON.parse(pinned), out: null }));
});

test('the districts: the Great Kiln at the heart, the Saggars as they were, six districts round it, the Gate Quarter facing the Calcine; each way crosses from outside the Seam Wall (the roofs from the tall pylon) into its own Gate Quarter section', () => {
  for (const seed of SEEDS) {
    const s = journey(seed), c = s.calcine, h = homeworldCentre(seed), seen = new Set();
    for (const p of capitalFootprint(seed)) { const d = sinterDistrict(seed, c.bearing, p.rx, p.ry, c.saggars); assert.ok(d === 'kiln' || d === 'saggars' || walkableDistrict(d), `${seed} ${d}`); seen.add(d); }
    for (const d of [...SINTER_DISTRICTS, 'kiln', 'saggars']) assert.ok(seen.has(d), `${seed} has ${d}`);
    assert.equal(sinterDistrict(seed, c.bearing, h.rx, h.ry, c.saggars), 'kiln'); assert.equal(sinterDistrict(seed, c.bearing, c.saggars.rx, c.saggars.ry, c.saggars), 'saggars');
    assert.equal(sinterDistrict(seed, c.bearing, c.site.rx, c.site.ry, c.saggars), null, 'the reach is not the city');
    const E = c.sinter.entries, used = [];
    for (const w of ['gate', 'culvert', 'roofs']) { const e = E[w]; assert.ok(e, `${seed} ${w}`);
      assert.equal(sinterDistrict(seed, c.bearing, e.inner.rx, e.inner.ry, c.saggars), 'gate');
      if (w === 'roofs') assert.deepEqual(e.outer, { rx: c.pylons.rx, ry: c.pylons.ry });
      else { const ws = wallSides(seed, e.outer.rx, e.outer.ry); assert.ok(ws?.[OPPOSITE[e.side]], `${seed} ${w}: a Seam Wall section on that side`); const [dx, dy] = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] }[e.side]; assert.deepEqual({ rx: e.inner.rx + dx, ry: e.inner.ry + dy }, e.outer); used.push(`${e.outer.rx},${e.outer.ry}`); }
      used.push(`i${e.inner.rx},${e.inner.ry}`); }
    assert.equal(new Set(used).size, used.length, `${seed} every crossing its own`); assert.ok(!used.includes(`${c.sluice.rx},${c.sluice.ry}`), 'never the sluice');
  }
});

test('a district\'s ground: every street, rung and roof reached from every open lane by the movement rules; walled toward the Kiln, the Saggars and the rim; patrol loops on the street; kinds known; at most 8 watchers', () => {
  let sections = 0;
  for (const seed of SEEDS.slice(0, 12)) {
    const s = journey(seed), c = s.calcine, foot = capitalFootprint(seed).filter((p) => walkableDistrict(sinterDistrict(seed, c.bearing, p.rx, p.ry, c.saggars)));
    for (const p of seed === 'CAL-0' ? foot : foot.filter((_, i) => i % 9 === 0)) {
      const m = sectionTerrain(seed, p.rx, p.ry, 1, walkerTerrainSteps(s, p.rx, p.ry)), S = m.sinter; assert.ok(S, `${seed} ${p.rx},${p.ry}`); sections++;
      const D = SINTER.districts[S.district]; assert.ok(S.patrols.length >= 1 && S.patrols.length <= D.patrols); assert.ok(D.patrols + SINTER.checkpoint.posts <= 8);
      for (const t of m.tiles) { assert.ok(t.blocked ? HOMEWORLD_BLOCKED.includes(t.kind) : HOMEWORLD_WALKABLE.includes(t.kind), t.kind); assert.ok(!LETHAL_KINDS.has(t.kind)); assert.doesNotMatch(t.kind, BANNED); }
      const lanes = Object.entries(m.exits).filter(([side]) => S.open[side]).map(([side, k]) => side === 'north' ? { x: k, y: 0 } : side === 'south' ? { x: k, y: 31 } : side === 'west' ? { x: 0, y: k } : { x: 31, y: k });
      const any = m.tiles.find((t) => open(t) && !t.elev), all = m.tiles.filter(open).length;
      for (const from of [...lanes, any]) { const go = walk(m, from); assert.equal(go.reduce((n, v) => n + v, 0), all, `${seed} ${p.rx},${p.ry} from ${from.x},${from.y}`); }
      for (const [side, dx, dy] of [['north', 0, -1], ['south', 0, 1], ['west', -1, 0], ['east', 1, 0]]) { const d = sinterDistrict(seed, c.bearing, p.rx + dx, p.ry + dy, c.saggars); assert.equal(S.open[side], walkableDistrict(d));
        if (!S.open[side]) for (let k = 0; k < 32; k++) { const q = side === 'north' ? { x: k, y: 0 } : side === 'south' ? { x: k, y: 31 } : side === 'west' ? { x: 0, y: k } : { x: 31, y: k }; assert.ok(m.tiles[idx(q.x, q.y)].blocked, `${seed} walled ${side}`); } }
      for (const loop of S.patrols) for (let i = 0; i < loop.length; i++) { const a = loop[i], b = loop[(i + 1) % loop.length]; assert.ok(a.x === b.x || a.y === b.y); for (let x = Math.min(a.x, b.x); x <= Math.max(a.x, b.x); x++) for (let y = Math.min(a.y, b.y); y <= Math.max(a.y, b.y); y++) { const t = m.tiles[idx(x, y)]; assert.ok(open(t) && !t.elev, `${seed} loop on the street`); } }
    }
  }
  assert.ok(sections > 100);
});

test('older ground is untouched: no section but a walkable district\'s gains a step, the chain\'s places and the rim are as slice 5 laid them, and a journey without a way keeps the capital as it was', () => {
  const h = (x) => createHash('sha1').update(JSON.stringify(x)).digest('hex').slice(0, 12);
  // b55d6696c: the Saggars, sluice, Pits, Pylons, Tollhouse, vault, Store and eight sections round the city (all ways recorded); then a
  // capital section's ground for a journey with no chain
  const S5 = {
    'CAL-1': ['91c7bf10db2b bddad2ff3583 52a4e22defbf 895ccd40a5ad f5d9360ad26c b2851cdb9d0d 81658fc8f3f5 552b6d846ffd b0f1a5d5ac41 1da54dfdcb97 c592792f2611 cf4dcab0f8a6 09577050f0dd 7776f0050fcf ef8eaf075d7b', 'f0d97f35b886'],
    'CAL-2': ['78f963769383 e7d48182d43a 6fec5df38cc4 6792c7431bbd 6bc879a9cda4 3a95a5bfb061 3899c68cbe62 ba6e96a8cddf 6d5746a4e0eb dfdfa01b5a15 dca5a7be7a96 12c187f7ea3d 99091aaa6244 751ce3e83d82 6b7b8f669417', '3b48666d271e'],
    'CAL-5': ['d3e8caa4ac61 dc54e91629f8 9fd6d4dbbc3d b8e2a252813b ba31fd004c73 438c2a0704ae fec625ca2425 dc54e91629f8 3a0ec9689385 6cbe5d45d1bf f43d4956178d ad518b5c1eb7 7881689527d6 34a569107a19 71607aa39fa5', '0d7e93b2c3ec'],
    'CAL-9': ['9065394bc5f5 86a34fa71cfc 39c55ce054a8 c080693ef856 9fb18b8e1b63 a54d83b5d406 e64b0e89abc6 4df19322a35d a72a42617ce1 2781f445b9c4 81b0abfe1560 bd574eecad93 b61718fbe15b f048b1dd9232 8dc08413314f', '2f6b505dd5ae'],
  };
  for (const [seed, [places, capital]] of Object.entries(S5)) {
    const s = journey(seed); offerPatternStore(s, 'dorcas'); const c = s.calcine, cen = homeworldCentre(seed);
    const T = (p) => { const m = sectionTerrain(seed, p.rx, p.ry, 1, walkerTerrainSteps(s, p.rx, p.ry)); return h([m.tiles, m.objects, m.enemySpawns]); };
    const rim = []; for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; rim.push({ rx: Math.round(cen.rx + Math.cos(a) * 6.3), ry: Math.round(cen.ry + Math.sin(a) * 6.3) }); }
    assert.equal([c.saggars, c.sluice, c.pits, c.pylons, c.toll, c.seconds, c.store, ...rim].map(T).join(' '), places, seed);
    const bare = Object.assign(freshSave(), { seed }), m = sectionTerrain(seed, cen.rx + 3, cen.ry, 1, walkerTerrainSteps(bare, cen.rx + 3, cen.ry)); assert.equal(h([m.tiles, m.objects]), capital);
    const shut = journey(seed, ['seconds']); assert.equal(sinterStep(shut, cen.rx + 3, cen.ry), null, 'no way, no city');
    for (let y = cen.ry - 9; y <= cen.ry + 9; y++) for (let x = cen.rx - 9; x <= cen.rx + 9; x++) { const st = sinterStep(s, x, y); assert.equal(!!st, walkableDistrict(sinterDistrict(seed, c.bearing, x, y, c.saggars)), `${seed} ${x},${y}`); }
  }
  const old = journey('CAL-5'), cen = homeworldCentre('CAL-5'), p = capitalFootprint('CAL-5').find((q) => walkableDistrict(sinterDistrict('CAL-5', old.calcine.bearing, q.rx, q.ry, old.calcine.saggars)));
  (old.atlas ||= {})[`${p.rx},${p.ry}`] = { landscapeVersion: 34 }; assert.equal(sinterStep(old, p.rx, p.ry), null, 'capital ground seen before the homeworld stays as it was'); assert.ok(cen);
  for (const f of ['sinter.ts', 'sinter-run.ts', 'sinter-watch.ts']) assert.doesNotMatch(readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), /Math\.random/, f);
});

test('the ways: the Kiln Pass and the culvert at the Seam Wall\'s foot, the line down from the tall crown; each lands by its walled side (the roofs on a roof), records the first way in once, and goes back out the same way', () => {
  const { g, s, c } = game('CAL-3');
  const gate = inBy(g, c, 'gate'); assert.ok(gate.o, 'the Kiln Pass stands outside'); assert.ok(gate.r.ok); const e = c.sinter.entries.gate;
  assert.deepEqual([g.rx, g.ry], [e.inner.rx, e.inner.ry]); assert.ok(g.map.sinter); assert.deepEqual({ x: g.player.x, y: g.player.y }, e.at); assert.equal(g.map.tiles[idx(e.at.x, e.at.y)].elev, 0);
  assert.equal(c.sinter.entered, true); assert.equal(c.sinter.by, 'gate'); assert.match(gate.r.message, /Sinter\./); assert.deepEqual(s.guidance.follow, { kind: 'quest', id: 'calcine:sinter', name: 'Sinter' });
  assert.ok(s.narrative.journal.some((j) => j.recordId === 'calcine:sinter')); assert.ok(normalizeCompassFollow(s.guidance.follow));
  assert.equal(g.enemies.filter((q) => String(q.id).startsWith('sinter:post:')).length, SINTER.checkpoint.posts, 'the checkpoint at the gate');
  const back = calcineAct(g, obj(g, 'sinter:out:gate'), 'leave'); assert.equal(back.message, SINTER.text.out); assert.deepEqual([g.rx, g.ry], [e.outer.rx, e.outer.ry]); assert.deepEqual({ x: g.player.x, y: g.player.y }, e.out);
  const cul = inBy(g, c, 'culvert'); assert.ok(cul.r.ok); assert.doesNotMatch(cul.r.message, /Sinter\./, 'the first way in is told once'); assert.equal(c.sinter.by, 'gate');
  assert.equal(g.enemies.filter((q) => String(q.id).startsWith('sinter:post:')).length, 0, 'no checkpoint at the culvert');
  const roofs = inBy(g, c, 'roofs'); assert.ok(roofs.o?.actions.includes('ride'), 'the line can be ridden'); assert.ok(roofs.r.ok); assert.ok(g.map.tiles[idx(g.player.x, g.player.y)].elev >= 1, 'down onto a roof');
  calcineAct(g, obj(g, 'sinter:out:roofs'), 'leave'); assert.deepEqual([g.rx, g.ry], [c.pylons.rx, c.pylons.ry]);
  // with only the Tollhouse done there is only the gate
  const { g: g2, c: c2 } = game('CAL-4', ['toll']); assert.ok(c2.sinter.entries.gate && !c2.sinter.entries.culvert); goTo(g2, c2.sinter.entries.gate.outer.rx, c2.sinter.entries.gate.outer.ry); assert.equal(g2.map.objects.filter((o) => o.kind === 'sinterWay').length, 1);
});

test('the gate with the Likeness worn: the checkpoint\'s posts let the Wayfarer by; without it they watch the way in', () => {
  const { g, s, c } = game('CAL-6', ['toll']); s.calcine.likeness = true; ensureCalcine(s); grantSkin(s, 'likeness:armour'); wearSkin(s, 'armour', 'likeness:armour');
  const r = inBy(g, c, 'gate').r; assert.equal(r.message.startsWith(SINTER.text.gateInMasked), true);
  const posts = g.enemies.filter((q) => q.sinterPost); assert.ok(posts.length && posts.every((q) => q.sinterWatch.blind)); assert.ok(g.enemies.filter((q) => q.sinterPatrol && !q.sinterPost).every((q) => !q.sinterWatch.blind && q.sinterWatch.near < SINTER.districts.gate.watch.near), 'the patrols\' zones shrink');
  s.wayfarer.cosmetics.worn.armour = null; tick(g); assert.ok(posts.every((q) => !q.sinterWatch.blind), 'mask off: the posts look again'); assert.equal(posts[0].sinterWatch.near, SINTER.checkpoint.watch.near);
});

test('the districts are walked edge to edge, never into the Great Kiln, the Saggars or out over the Seam Wall', () => {
  const { g, c } = game('CAL-7'); inBy(g, c, 'culvert'); const seed = 'CAL-7';
  const sideOf = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] }, start = { rx: g.rx, ry: g.ry };
  const onward = Object.entries(sideOf).find(([side]) => g.map.sinter.open[side]); assert.ok(onward); const [side, [dx, dy]] = onward;
  Object.assign(g.player, side === 'north' ? { x: g.map.exits.north, y: -.1 } : side === 'south' ? { x: g.map.exits.south, y: 31 } : side === 'west' ? { x: -.1, y: g.map.exits.west } : { x: 31, y: g.map.exits.east });
  g.transitionSection(dx, dy); assert.deepEqual([g.rx, g.ry], [start.rx + dx, start.ry + dy], 'on into the next district'); assert.ok(g.map.sinter);
  const rimSide = c.sinter.entries.culvert.side; goTo(g, start.rx, start.ry); const [rdx, rdy] = sideOf[rimSide]; g.player.x = 16; g.player.y = 16;
  assert.equal(g.transitionSection(rdx, rdy), false); assert.deepEqual([g.rx, g.ry], [start.rx, start.ry]); assert.equal(g.message, SINTER.text.sealedRim);
  const h = homeworldCentre(seed); let next = null;
  for (const p of capitalFootprint(seed)) { if (!walkableDistrict(sinterDistrict(seed, c.bearing, p.rx, p.ry, c.saggars))) continue; for (const [s2, [x, y]] of Object.entries(sideOf)) if (sinterDistrict(seed, c.bearing, p.rx + x, p.ry + y, c.saggars) === 'kiln') next = { p, x, y }; if (next) break; }
  goTo(g, next.p.rx, next.p.ry); g.player.x = 16; g.player.y = 16; assert.equal(g.transitionSection(next.x, next.y), false); assert.equal(g.message, SINTER.text.sealedKiln); assert.ok(h);
});

test('what a patrol sees: its near circle, its cone with a clear line (asked only inside the cone), never a Wayfarer above it, nothing while blind; the Likeness shrinks the circle and the cone\'s reach', () => {
  const w = scaleWatch({}, { near: 2, sight: 7, cone: 40 }, { zone: 1, cone: 1 }), e = { x: 10, y: 10 }, east = { x: 1, y: 0 }; let rays = 0; const clear = () => { rays++; return true; };
  assert.equal(sinterSees(w, e, { x: 11.5, y: 10 }, { x: -1, y: 0 }, 0, 0, clear), true, 'near: even behind it'); assert.equal(rays, 0);
  assert.equal(sinterSees(w, e, { x: 15, y: 11 }, east, 0, 0, clear), true); assert.equal(rays, 1);
  assert.equal(sinterSees(w, e, { x: 15, y: 15 }, east, 0, 0, clear), false, 'outside the cone'); assert.equal(sinterSees(w, e, { x: 18, y: 10 }, east, 0, 0, clear), false, 'past its sight'); assert.equal(rays, 1, 'no ray outside the cone');
  assert.equal(sinterSees(w, e, { x: 15, y: 10 }, east, 0, 0, () => false), false, 'a wall between');
  assert.equal(sinterSees(w, e, { x: 11, y: 10 }, east, 0, 1, clear), false, 'it never looks up'); assert.equal(sinterSees(w, e, { x: 15, y: 10 }, east, 2, 2, clear), true, 'a watcher on a roof sees the roof');
  assert.equal(sinterSees(scaleWatch({}, { near: 2, sight: 7, cone: 40 }, null, true), e, { x: 10.5, y: 10 }, east, 0, 0, clear), false, 'blind');
  const m = scaleWatch({}, { near: 2, sight: 7, cone: 40 }, { zone: .6, cone: .6 }); assert.deepEqual([m.near, +m.sight.toFixed(2), m.cone], [1.2, 4.2, 40]);
  assert.equal(sinterSees(m, e, { x: 15, y: 10 }, east, 0, 0, clear), false, 'masked: out of the shrunk cone'); assert.equal(sinterSees(w, e, { x: 15, y: 10 }, east, 0, 0, clear), true);
});

test('a district\'s alarm: raised a level at a time to its top, held while seen, a level lower for each ebb unseen; reinforcements capped, halved with the slip fouled, never over the spawner\'s cap', () => {
  const A = SINTER.alarm, a = { level: 0, at: 0 };
  raiseAlarm(a, 10, A.ebb, A.max); assert.deepEqual(a, { level: 1, at: 10 }); raiseAlarm(a, 11, A.ebb, A.max); raiseAlarm(a, 12, A.ebb, A.max); raiseAlarm(a, 13, A.ebb, A.max); assert.equal(a.level, A.max);
  assert.equal(alarmLevel(a, 13 + A.ebb - .01, A.ebb), 3); assert.equal(alarmLevel(a, 13 + A.ebb, A.ebb), 2); assert.equal(alarmLevel(a, 13 + 3 * A.ebb, A.ebb), 0);
  holdAlarm(a, 13 + A.ebb + 1, A.ebb); assert.deepEqual(a, { level: 2, at: 13 + A.ebb + 1 }); holdAlarm(a, 1000, A.ebb); assert.deepEqual(a, { level: 0, at: 0 });
  assert.deepEqual([0, 1, 2, 3].map((l) => reinforcementCap(l, A, false, THRALL.spawner.cap)), [0, 2, 4, 6]); assert.deepEqual([0, 1, 2, 3].map((l) => reinforcementCap(l, A, true, THRALL.spawner.cap)), [0, 1, 2, 3]);
  assert.equal(reinforcementCap(3, A, false, 4), 4, 'never over the cap');
});

test('spotted in the city: the bells ring city-wide before the Pylons are done and in one district after; patrols called; reinforcements rise to the cap, kept over an exact resume; unseen, the alarm ebbs and they sink back; never a fail state', () => {
  const { g, s, c } = game('CAL-8', ['slip', 'toll']); inBy(g, c, 'culvert'); const here = g.map.sinter.district, { rx, ry } = g;
  const p0 = g.enemies.find((q) => q.id === 'sinter:patrol:0'); p0.aggro = true; tick(g);
  assert.equal(g.message, SINTER.text.spottedCity); assert.deepEqual(Object.keys(c.sinter.alarm).sort(), [...SINTER.walkable].sort(), 'city-wide'); assert.equal(c.sinter.spotted, true);
  assert.ok(g.enemies.filter((q) => q.sinterPatrol).every((q) => q.aggro), 'the patrol calls its kin'); assert.ok(s.narrative.journal.some((j) => j.recordId === 'calcine:sinter-bells'));
  for (let i = 0; i < 3; i++) { for (const q of g.enemies) if (q.sinterPatrol) q.sinterAlert = false; tick(g); } // three more spottings: the top level
  assert.equal(alarmLevel(c.sinter.alarm[here], s.playSeconds, SINTER.alarm.ebb), SINTER.alarm.max);
  tick(g, 60, .25); const cap = reinforcementCap(SINTER.alarm.max, SINTER.alarm, true, THRALL.spawner.cap), rf = g.enemies.filter((q) => q.sinterRf && !q.dead); assert.ok(rf.length >= 1 && rf.length <= cap, `${rf.length} of ${cap}`);
  assert.ok(rf.every((q) => q.noRewards && q.aggro && q.thrall), 'thralls out of the ground, no spoils');
  const ids = rf.map((q) => q.id).sort(), alarm = JSON.stringify(c.sinter.alarm); goTo(g, rx, ry);
  assert.deepEqual(g.enemies.filter((q) => q.sinterRf && !q.dead).map((q) => q.id).sort(), ids, 'kept with the section'); assert.equal(JSON.stringify(c.sinter.alarm), alarm, 'the alarm kept');
  // unseen (up on a roof, out of every ground watcher's sight): it ebbs, and at nothing the bells stop
  const roof = g.map.tiles.find((t) => (t.elev || 0) >= 1 && !t.blocked && t.kind !== 'silverRung'); Object.assign(g.player, { x: roof.x, y: roof.y });
  tick(g, Math.ceil((SINTER.alarm.max * SINTER.alarm.ebb + 1) / .25), .25);
  assert.equal(alarmLevel(c.sinter.alarm[here], s.playSeconds, SINTER.alarm.ebb), 0); assert.equal(g.enemies.filter((q) => q.sinterRf).length, 0, 'sunk back'); assert.ok(g.enemies.filter((q) => q.sinterPatrol && !q.dead).every((q) => !q.aggro));
  assert.equal(g.message, SINTER.text.calm); assert.equal(c.quests.slip.status, 'done'); assert.ok(g.player.hp > 0);
  // after the Pylons, one district only
  const { g: g2, c: c2 } = game('CAL-8', ['slip', 'toll', 'pylons']); inBy(g2, c2, 'culvert'); g2.enemies.find((q) => q.id === 'sinter:patrol:0').aggro = true; tick(g2);
  assert.deepEqual(Object.keys(c2.sinter.alarm), [g2.map.sinter.district]); assert.equal(g2.message, SINTER.text.spotted);
});

test('a patrol on its beat: roused by a Wayfarer in its cone on its own level, never by one on a roof above it; it looks at most once a check', () => {
  const mk = (level) => { let rays = 0; const p = { x: 13, y: 10, hp: 1e9 };
    const w: any = { player: p, dt: 1 / 30, now: 0, enemies: [], fx: [], playerVelocity: { x: 0, y: 0 }, open: () => true, tileOpen: () => true, los: () => { rays++; return true; }, move() { return true; }, hurt() { return true; }, slow() {}, push() { return true; }, pull() { return true; }, poison() {}, stun() {}, addEffect() {}, effects: () => [], elevation: (x, y) => Math.hypot(x - p.x, y - p.y) < .3 ? level : 0 };
    const e = createCombatant(SINTER.patrol, 10, 10, false, []); Object.assign(e, { id: 'sinter:patrol:0', advLoop: [{ x: 10, y: 10 }, { x: 20, y: 10 }], advLeg: 1, sinterPatrol: true, sinterPhase: 0, sinterWatch: scaleWatch({}, SINTER.districts.gate.watch, null) }); w.enemies.push(e);
    for (let t = 0; t < 30; t++) { w.now += w.dt * 1000; updatePackMonster(e, w); if (e.aggro) break; } return { e, rays: () => rays }; };
  assert.equal(mk(0).e.aggro, true, 'seen on the street'); const up = mk(2); assert.equal(!!up.e.aggro, false, 'never on a roof'); assert.equal(up.rays(), 0);
  const steady = mk(0); assert.ok(steady.rays() <= 2);
});

test('the Unfinished\'s underways: with the allies, a door in one section of each district leads on to the next district\'s', () => {
  const { g, s, c } = game('CAL-9'); assert.equal(c.allies, true); inBy(g, c, 'gate');
  const d0 = 'gate', at = underwaySection('CAL-9', c.bearing, d0, c.saggars); goTo(g, at.rx, at.ry); const door = obj(g, 'sinter:underway'); assert.ok(door);
  const r = calcineAct(g, door, 'go'); assert.ok(r.ok); assert.equal(g.map.sinter.district, SINTER.walkable[1]); assert.deepEqual({ rx: g.rx, ry: g.ry }, underwaySection('CAL-9', c.bearing, SINTER.walkable[1], c.saggars)); assert.ok(obj(g, 'sinter:underway'));
  const { g: g2, c: c2 } = game('CAL-9', ['toll']); assert.equal(c2.allies, false); goTo(g2, at.rx, at.ry); assert.equal(obj(g2, 'sinter:underway'), undefined, 'without the allies, none'); assert.ok(s);
});

test('the Blank Row\'s figures stand still; one has moved since you last looked; the Leads and the compass follow Sinter (the ways from outside, the Kept Streets inside)', () => {
  const { g, s, c } = game('CAL-1'), seed = 'CAL-1';
  const row = capitalFootprint(seed).find((p) => sinterDistrict(seed, c.bearing, p.rx, p.ry, c.saggars) === 'blank'); inBy(g, c, 'gate'); goTo(g, row.rx, row.ry);
  const figs = g.map.objects.filter((o) => o.kind === 'sinterFigure'); assert.ok(figs.length >= 3); assert.equal(figs.filter((o) => o.state === 'turned').length, 1);
  assert.equal(calcineAct(g, figs.find((o) => o.state === 'still'), 'look').message, SINTER.text.figure);
  const leads = calcineLeads(s, { rx: c.sluice.rx, ry: c.sluice.ry }), city = leads.find((l) => l.follow.id === 'calcine:sinter'); assert.ok(city); assert.equal(leads[0].title, 'The Saggars', 'the chain\'s first Lead as before');
  const out = sinterTarget(s, { rx: c.sluice.rx, ry: c.sluice.ry }); assert.ok(['gate', 'culvert', 'roofs'].some((w) => c.sinter.entries[w].outer.rx === out.rx && c.sinter.entries[w].outer.ry === out.ry));
  const inside = calcineTarget(s, { rx: g.rx, ry: g.ry }, 'calcine:sinter'); assert.equal(inside.name, SINTER.names.kept); assert.equal(sinterDistrict(seed, c.bearing, inside.rx, inside.ry, c.saggars), 'kept');
  assert.ok(normalizeCompassFollow({ kind: 'quest', id: 'calcine:sinter', name: 'Sinter' }));
});

test('the drawings: the watchers\' zones (pale, red once looking), the ways, the underway door and the figures draw without error', () => {
  let n = 0; const ctx: any = new Proxy({}, { get: (_t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (...a: any[]) => { n++; for (const v of a) if (typeof v === 'number') assert.ok(Number.isFinite(v)); } : undefined, set: () => true });
  drawSinterWatch(ctx, [{ x: 4, y: 5, sinterWatch: { near: 2, sight: 7, cone: 40 }, advHeading: { x: 0, y: 1 } }, { x: 9, y: 9, aggro: true, sinterWatch: { near: 1.2, sight: 4.2, cone: 40 } }, { x: 1, y: 1, sinterWatch: { blind: true } }, { x: 2, y: 2, dead: true, sinterWatch: { near: 1 } }], 32);
  for (const o of [{ kind: 'sinterWay', way: 'gate' }, { kind: 'sinterWay', way: 'gate', inside: true }, { kind: 'sinterWay', way: 'culvert' }, { kind: 'sinterWay', way: 'roofs', inside: true }, { kind: 'sinterUnderway' }, { kind: 'sinterFigure', state: 'still' }, { kind: 'sinterFigure', state: 'turned' }]) drawCalcineObject(ctx, { x: 5, y: 6, ...o }, 32, 1000, true);
  assert.ok(n > 40);
});
