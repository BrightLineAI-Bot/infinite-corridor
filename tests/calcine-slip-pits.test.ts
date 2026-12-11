// The Calcine's outer quests, slice 2 (Machine Homeworld phase 2; docs/machine-homeworld-story.md Quest 2): the Slip Pits. Offered at
// the Saggars by Dorcas or Wick once the Tithe Road is done; a clay quarry pinned on unseen ground of the reach within 12 sections of
// the Calcine's centre, laid only on its own section; meres of white slip that kill as deep water does; the Levigator, whose four
// sluices are its weak points; its fall leaves the slip grey and records the culvert (a way into Sinter, opening nothing yet).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, sectionTerrain, walkerTerrainSteps, footprintHazard } from '../src/game.ts';
import { LETHAL_KINDS } from '../src/landscape.ts';
import { MONSTER_PACK, ATTACK_MODULES } from '../src/monster-pack.ts';
import { homeworldCentre, homeworldDistance, homeworldZone, wallSides, HOMEWORLD_WALKABLE, HOMEWORLD_BLOCKED, HOMEWORLD_LETHAL, HOMEWORLD_ATLAS } from '../src/machine-homeworld.ts';
import { HOMEWORLD_PAINT } from '../src/machine-homeworld-render.ts';
import { CALCINE, ensureCalcine, beginCalcine, advanceTithe, chooseSlipPits, offerSlipPits, advanceSlip, calcineTarget, calcineLead, calcineKey, slipFouled } from '../src/calcine.ts';
import { SLIP_PITS, SLIP_PITS_LAYOUT, SLIP_IDS, SLIP_SLUICE_IDS, slipPitsStep } from '../src/calcine-slip.ts';
import { calcineAct, calcineTick } from '../src/calcine-run.ts';
import { PATTERN_STORE } from '../src/calcine-store.ts';
import { compassFollowTarget } from '../src/atlas-view.ts';
import { drawLevigator, drawCalcineObject, drawCalcineGround } from '../src/calcine-render.ts';

const W = 32, idx = (x, y) => y * W + x, N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const SEEDS = Array.from({ length: 40 }, (_, i) => `CAL-${i}`);
const doneTithe = (s) => { beginCalcine(s, 'wander'); for (const st of ['cages', 'sluice', 'sneak', 'done']) advanceTithe(s, st); return s; };
const game = (seed) => { const s = freshSave(); s.seed = seed; const g = new Game(s, 0); return { g, s }; };
const goTo = (g, rx, ry) => { g.snapshotArea(); g.rx = rx; g.ry = ry; g.loadArea('overworld', false); return g; }; // a crossing: the section left is kept first
const saggars = (seed) => { const { g, s } = game(seed); doneTithe(s); goTo(g, s.calcine.saggars.rx, s.calcine.saggars.ry); return { g, s }; };
const obj = (g, id) => g.map.objects.find((o) => o.id === id);
const offered = (seed, who = 'dorcas') => { const { g, s } = saggars(seed); calcineAct(g, obj(g, who === 'dorcas' ? 'calcine:dorcas' : 'calcine:saggars-wick'), 'talk'); return { g, s }; };
const atPits = (seed) => { const { g, s } = offered(seed); goTo(g, s.calcine.pits.rx, s.calcine.pits.ry); return { g, s }; };
const lev = (g) => g.enemies.find((e) => e.id === SLIP_IDS.levigator && !e.dead);
// Walking: no blocked tile, no slip, climb at most one level, drop any height.
const open = (t) => !!t && !t.blocked && !LETHAL_KINDS.has(t.kind);
const walk = (m, from, back = false) => { const go = new Uint8Array(1024), q = [idx(from.x, from.y)]; go[q[0]] = 1;
  for (let h = 0; h < q.length; h++) { const i = q[h], x = i % W, y = (i - x) / W, a = m.tiles[i];
    for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy, j = idx(nx, ny); if (nx < 0 || ny < 0 || nx >= W || ny >= W || go[j]) continue; const b = m.tiles[j]; if (!open(b)) continue;
      const up = back ? (a.elev || 0) - (b.elev || 0) : (b.elev || 0) - (a.elev || 0); if (up > 1) continue; go[j] = 1; q.push(j); } }
  return go; };
const lanes = (m) => Object.entries(m.exits || {}).filter(([, k]) => Number.isInteger(k)).map(([side, k]) => side === 'north' ? { x: k, y: 0 } : side === 'south' ? { x: k, y: 31 } : side === 'west' ? { x: 0, y: k } : { x: 31, y: k });

test('ensureCalcine: the Slip Pits stay unoffered until the Tithe Road is done; junk is normalised, unknown fields kept; the ways recorded', () => {
  const s = freshSave(); assert.equal(s.calcine.quests.slip.status, 'none'); assert.equal(s.calcine.pits, null); assert.deepEqual(s.calcine.ways, { gate: false, culvert: false, roofs: false });
  assert.deepEqual(Object.keys(freshSave()).sort(), Object.keys(migrateSave(freshSave())).sort());
  const early = freshSave(); early.seed = 'CAL-2'; beginCalcine(early, 'wander'); early.calcine.pits = { rx: 1, ry: 2 }; early.calcine.quests.slip = { status: 'open', mine: 1 };
  ensureCalcine(early); assert.equal(early.calcine.quests.slip.status, 'none', 'not before the Tithe Road is done'); assert.equal(early.calcine.pits, null); assert.equal(early.calcine.quests.slip.mine, 1);
  assert.equal(offerSlipPits(early, 'dorcas'), false);
  const junk = doneTithe(Object.assign(freshSave(), { seed: 'CAL-2' })); junk.calcine.pits = { rx: 4, ry: 5 }; junk.calcine.quests.slip = { status: 'weird', step: 'nowhere', sluices: ['x', SLIP_SLUICE_IDS[1], SLIP_SLUICE_IDS[1]], by: 9 }; junk.calcine.ways = { culvert: 'yes', other: 3 };
  const c = ensureCalcine(junk); assert.equal(c.quests.slip.status, 'open'); assert.equal(c.quests.slip.step, 'pits'); assert.deepEqual(c.quests.slip.sluices, [SLIP_SLUICE_IDS[1]]); assert.equal(c.quests.slip.by, 'dorcas');
  assert.equal(c.pitsLayout, SLIP_PITS.layout); assert.equal(c.ways.culvert, false); assert.equal(c.ways.other, 3, 'unknown fields kept');
  const done = JSON.parse(JSON.stringify(junk)); done.calcine.quests.slip.status = 'done'; const back = migrateSave(done).calcine;
  assert.equal(back.quests.slip.step, 'done'); assert.equal(back.ways.culvert, true, 'done: the culvert is won'); assert.deepEqual(back.quests.slip.sluices, SLIP_SLUICE_IDS);
});

test('the quarry\'s place: chosen when offered, within 12 sections of the centre on the reach, off the wall and the Tithe Road, on unseen ground; pinned once', () => {
  for (const seed of SEEDS) {
    const s = doneTithe(Object.assign(freshSave(), { seed })), c = s.calcine, C = homeworldCentre(seed);
    const p = chooseSlipPits(seed, c.bearing); assert.deepEqual(chooseSlipPits(seed, c.bearing), p, 'deterministic');
    const d = homeworldDistance(seed, p.rx + .5, p.ry + .5); assert.ok(d >= SLIP_PITS.site.min && d <= SLIP_PITS.site.max, `${seed} distance ${d}`);
    assert.ok(Math.max(Math.abs(p.rx - C.rx), Math.abs(p.ry - C.ry)) <= CALCINE.site.keep, `${seed} within keep`);
    assert.equal(homeworldZone(seed, p.rx, p.ry), 'reach'); assert.ok(!wallSides(seed, p.rx, p.ry), `${seed} clear of the Seam Wall`);
    assert.ok(offerSlipPits(s, 'wick')); assert.notDeepEqual(c.pits, c.site, 'never the Tithe Road'); assert.equal(c.quests.slip.by, 'wick');
    const other = chooseSlipPits(seed, c.bearing, { seen: (x, y) => x === p.rx && y === p.ry }); assert.notDeepEqual(other, p, 'unseen ground first');
    const pinned = JSON.stringify(c); assert.equal(offerSlipPits(s, 'dorcas'), false, 'once only'); assert.equal(JSON.stringify(c), pinned, 'never moved');
  }
});

test('the quarry\'s ground: terraces of clay down to four meres of white slip; every exit reaches the berth and every sluice, and nothing is a trap', () => {
  const L = SLIP_PITS_LAYOUT[1];
  for (const seed of SEEDS) {
    const s = doneTithe(Object.assign(freshSave(), { seed })); offerSlipPits(s, 'dorcas', { avoid: (x, y) => !!walkerTerrainSteps(s, x, y).landscape.hamlet }); const { rx, ry } = s.calcine.pits;
    const m = sectionTerrain(seed, rx, ry, 1, walkerTerrainSteps(s, rx, ry)), S = m.slipPits; assert.ok(S, `${seed} laid`);
    let meres = 0; for (const t of m.tiles) { if (t.x >= L.region[0] && t.x <= L.region[1] && t.y >= L.region[0] && t.y <= L.region[1]) assert.ok(['slipClay', 'slipMere'].includes(t.kind), `${seed} ${t.kind}`); else assert.notEqual(t.kind, 'slipMere'); if (t.kind === 'slipMere') meres++; } // outside the quarry, the ground as generated (a canyon crossing the Calcine is let be)
    assert.equal(meres, 4 * (16 - 1), `${seed} four meres, each a corner rounded`);
    for (const t of m.tiles) if (t.mhForm) { const r = (t.mhR || 0) + (t.mhLv || 0); assert.ok(t.mhCx + r < L.region[0] || t.mhCx - r > L.region[1] + 1 || t.mhCy + r < L.region[0] || t.mhCy - r > L.region[1] + 1, `${seed} no form reaches into the quarry`); }
    const from = walk(m, S.berth), home = walk(m, S.berth, true);
    for (const q of [...S.sluices]) assert.ok(from[idx(q.x, q.y)] && home[idx(q.x, q.y)], `${seed} sluice ${q.x},${q.y} both ways`);
    const ls = lanes(m); assert.ok(ls.length >= 2, `${seed} lanes`);
    for (const e of ls) assert.ok(from[idx(e.x, e.y)] && home[idx(e.x, e.y)], `${seed} exit ${e.x},${e.y} reaches the berth and back`);
    for (let i = 0; i < 1024; i++) if (from[i]) { const x = i % W, y = (i - x) / W; if (x >= L.region[0] && x <= L.region[1] && y >= L.region[0] && y <= L.region[1]) assert.ok(home[i], `${seed} ${x},${y} reached but not left`); }
    assert.equal(m.enemySpawns.filter((p) => p.x >= L.region[0] && p.x <= L.region[1] && p.y >= L.region[0] && p.y <= L.region[1]).length, 0);
    assert.equal(slipPitsStep(s, rx + 1, ry), null, 'only its own section is laid');
  }
  for (const k of ['slipClay', 'slipMere']) assert.ok(HOMEWORLD_PAINT[k] && HOMEWORLD_ATLAS[k], k);
  assert.ok(LETHAL_KINDS.has('slipMere') && !LETHAL_KINDS.has('slipClay'));
  for (const k of ['slipClay', 'slipMere']) assert.doesNotMatch(k, /sea|pit|hole|void|abyss|lava|magma|cinder|ember|water|pool|river|gate|sky|star/i);
});

test('older ground is untouched: every section regenerates as it did before this slice (fingerprints from r1228), and only the quarry gains a step', () => {
  // r1228 (fd6881f93): sectionTerrain's tiles for these sections, the Tithe Road done and nothing offered
  const R1228 = ['CAL-1:0,0:28eeb41d6088', 'CAL-1:3,-2:1031e730b556', 'CAL-1:-1283,343:ead1ae7a8ba2', 'CAL-1:-1298,346:e907c58cd307', 'CAL-1:-1291,352:afde8dd3b069', 'CAL-1:-1287,337:c48d01ecd3b3',
    'CAL-7:0,0:6058c9c3647f', 'CAL-7:3,-2:2b20582810da', 'CAL-7:1184,-611:0bb795b2415a', 'CAL-7:1169,-608:8227eccb272b', 'CAL-7:1176,-602:e46b82030379', 'CAL-7:1180,-617:1e0be2f636c1'];
  const h = (m) => createHash('sha1').update(JSON.stringify(m.tiles)).digest('hex').slice(0, 12);
  for (const seed of ['CAL-1', 'CAL-7']) {
    const { g, s } = game(seed); doneTithe(s); const c = homeworldCentre(seed), list = [[0, 0], [3, -2], [c.rx + 8, c.ry], [c.rx - 7, c.ry + 3], [c.rx, c.ry + 9], [c.rx + 4, c.ry - 6]];
    const now = list.map(([rx, ry]) => `${seed}:${rx},${ry}:${h(sectionTerrain(seed, rx, ry, 1, g.sectionTerrainSteps(rx, ry)))}`);
    assert.deepEqual(now, R1228.filter((k) => k.startsWith(`${seed}:`)));
    const before = Object.fromEntries(list.map(([rx, ry]) => [`${rx},${ry}`, JSON.stringify(g.sectionTerrainSteps(rx, ry))]));
    offerSlipPits(s, 'dorcas'); const p = s.calcine.pits;
    for (const [rx, ry] of list) if (rx !== p.rx || ry !== p.ry) assert.equal(JSON.stringify(g.sectionTerrainSteps(rx, ry)), before[`${rx},${ry}`], `${seed} ${rx},${ry} unchanged by the offer`);
    assert.ok(g.sectionTerrainSteps(p.rx, p.ry).slipPits && walkerTerrainSteps(s, p.rx, p.ry).slipPits, 'the quarry, for the Wayfarer and a walker alike');
  }
  for (const f of ['calcine.ts', 'calcine-run.ts', 'calcine-render.ts', 'calcine-slip.ts']) assert.doesNotMatch(readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), /Math\.random/, f);
});

test('the offer: Dorcas or Wick gives the lead once the Tithe Road is done; the compass leads out by the sluice, then to the quarry', () => {
  for (const who of ['dorcas', 'wick']) {
    const { g, s } = offered('CAL-4', who), c = s.calcine;
    assert.equal(c.quests.slip.status, 'open'); assert.equal(c.quests.slip.by, who); assert.match(g.message, who === 'dorcas' ? /white slip/ : /Slip Pits/);
    assert.ok(s.narrative.journal.some((j) => j.recordId === 'calcine:slip' && j.text.includes(SLIP_PITS.text.begun)), 'the Journal takes it up');
    assert.deepEqual(s.guidance.follow, { kind: 'quest', id: 'calcine:slip', name: SLIP_PITS.names.quest }); // any order (Tim 2026-12-11): each outer quest its own compass choice
    const inSag = calcineTarget(s, { rx: g.rx, ry: g.ry }); assert.equal(inSag.name, SLIP_PITS.names.outlet); assert.ok(Number.isFinite(inSag.x), 'from the Saggars: the way out');
    const out = calcineTarget(s, { rx: c.sluice.rx, ry: c.sluice.ry }); assert.deepEqual([out.rx, out.ry], [c.pits.rx, c.pits.ry]);
    assert.equal(compassFollowTarget(s, s.guidance.follow, { here: { rx: c.sluice.rx, ry: c.sluice.ry } })?.rx, c.pits.rx);
    assert.equal(calcineLead(s).title, SLIP_PITS.names.quest); assert.match(calcineKey(s), /open:pits/);
    const again = calcineAct(g, obj(g, who === 'dorcas' ? 'calcine:dorcas' : 'calcine:saggars-wick'), 'talk').message; assert.equal(again, who === 'dorcas' ? PATTERN_STORE.text.offerDorcas : PATTERN_STORE.text.offerWick, 'any order (Tim 2026-12-11): the next talk offers the next quest');
    while (CALCINE.outer.some((q) => c.quests[q].status === 'none')) calcineAct(g, obj(g, 'calcine:dorcas'), 'talk'); s.guidance.follow = { kind: 'quest', id: 'calcine:slip' }; // the rest offered (slices 4 and 5)
    const open = calcineAct(g, obj(g, who === 'dorcas' ? 'calcine:dorcas' : 'calcine:saggars-wick'), 'talk').message; assert.equal(open, who === 'dorcas' ? SLIP_PITS.text.dorcasOpen : SLIP_PITS.text.wickOpen, 'then the followed quest\'s word');
  }
  const { g, s } = game('CAL-4'); beginCalcine(s, 'wander'); for (const st of ['cages', 'sluice', 'sneak']) advanceTithe(s, st); goTo(g, s.calcine.saggars.rx, s.calcine.saggars.ry);
  calcineAct(g, obj(g, 'calcine:dorcas'), 'talk'); assert.equal(s.calcine.quests.slip.status, 'none', 'not offered mid-sneak');
});

test('the Levigator: on its berth with its four sluices; a broken sluice takes a share and stops it; all four end its drag; its fall greys the slip and records the culvert', () => {
  const { g, s } = atPits('CAL-6'), sl = s.calcine.quests.slip, B = SLIP_PITS.levigator;
  assert.equal(sl.step, 'levigator', 'arriving begins the fight'); assert.ok(g.map.slipPits);
  const e = lev(g); assert.ok(e && e.kind === 'levigator' && e.calcineScaled); assert.deepEqual([e.x, e.y], [SLIP_PITS_LAYOUT[1].berth.x, SLIP_PITS_LAYOUT[1].berth.y]);
  assert.equal(MONSTER_PACK.levigator.prototypeOnly, true); assert.equal(MONSTER_PACK.levigator.noEcho, true); assert.equal(Object.keys(MONSTER_PACK).at(-1), 'pachy');
  for (const a of MONSTER_PACK.levigator.attacks) assert.ok(ATTACK_MODULES[a]?.text, a);
  const sluices = g.map.objects.filter((o) => o.kind === 'calcineSlipSluice'); assert.equal(sluices.length, 4);
  for (const o of sluices) assert.ok(!LETHAL_KINDS.has(g.map.tiles[idx(o.x, o.y)].kind) && !g.map.tiles[idx(o.x, o.y)].blocked);
  const hp0 = e.hp; calcineAct(g, sluices[0], 'break'); assert.equal(e.hp, hp0 - Math.round(e.maxHp * B.sluiceShare)); assert.equal(e.pack?.attack ?? null, null); assert.ok(e.pack.gap >= B.stagger);
  assert.deepEqual(sl.sluices, [sluices[0].id]); assert.equal(g.map.calcine.pits.grey[0], true); assert.equal(calcineAct(g, sluices[0], 'break').ok, false, 'once');
  // exact resume: leave and come back; the engine keeps its health, the sluice stays broken
  const hp1 = e.hp, { rx, ry } = s.calcine.pits; goTo(g, rx + 1, ry); goTo(g, rx, ry);
  assert.equal(lev(g).hp, hp1); assert.equal(obj(g, sluices[0].id).state, 'broken'); assert.equal(g.map.calcine.pits.grey[0], true);
  for (const o of g.map.objects.filter((q) => q.kind === 'calcineSlipSluice' && q.state !== 'broken')) calcineAct(g, o, 'break');
  assert.ok(!lev(g).packAttacks.includes('slipDrag'), 'starved: no drag'); assert.equal(g.message, SLIP_PITS.text.lastSluice); assert.ok(lev(g).hp >= 1);
  const L = lev(g); L.hp = 0; L.dead = true; g.defeatEnemy(L);
  assert.equal(sl.status, 'done'); assert.equal(s.calcine.ways.culvert, true); assert.ok(slipFouled(s)); assert.ok(g.map.calcine.pits.grey.every(Boolean));
  assert.ok(s.narrative.journal.some((j) => j.recordId === 'calcine:levigator' && j.text.includes('culvert')), 'the Journal records it');
  goTo(g, rx + 1, ry); goTo(g, rx, ry); assert.equal(lev(g), undefined, 'it stays down');
  // Dorcas's word after, once; then (since slice 3) she offers the Pattern Store
  goTo(g, s.calcine.saggars.rx, s.calcine.saggars.ry);
  assert.equal(calcineAct(g, obj(g, 'calcine:dorcas'), 'talk').message, SLIP_PITS.text.dorcasAfter);
  assert.equal(calcineAct(g, obj(g, 'calcine:dorcas'), 'talk').message, PATTERN_STORE.text.offerDorcas);
  assert.equal(s.calcine.quests.mould.status, 'open');
});

test('the white slip: a step onto a mere is a death; the sluices stand inside the drag; a fresh engine counts broken sluices', () => {
  const { g, s } = atPits('CAL-8'), M = g.map, p = g.player, R = SLIP_PITS_LAYOUT[1].meres[0];
  assert.equal(footprintHazard(M, W, R[0] + 1.5 - .5, R[1] + 1.5 - .72), 'slipMere');
  Object.assign(p, { x: R[0] + 1, y: R[1] + 1 }); p.hp = 50; calcineTick(g, 1 / 60, 0); assert.equal(p.hp, 0); assert.equal(g.message, SLIP_PITS.text.death);
  Object.assign(p, { x: SLIP_PITS_LAYOUT[1].sluices[0].x, y: SLIP_PITS_LAYOUT[1].sluices[0].y }); p.hp = 50; calcineTick(g, 1 / 60, 0); assert.equal(p.hp, 50, 'the bench holds');
  const A = ATTACK_MODULES.slipDrag; assert.ok(A.reach > Math.hypot(SLIP_PITS_LAYOUT[1].sluices[0].x - 15, SLIP_PITS_LAYOUT[1].sluices[0].y - 15), 'the sluices stand inside the drag');
  // a fresh engine (no snapshot kept) on a journey with two sluices broken starts that much lower
  const { g: g2, s: s2 } = offered('CAL-8'); s2.calcine.quests.slip.sluices = SLIP_SLUICE_IDS.slice(0, 2); advanceSlip(s2, 'levigator'); goTo(g2, s2.calcine.pits.rx, s2.calcine.pits.ry);
  const e2 = lev(g2); assert.equal(e2.hp, e2.maxHp - 2 * Math.round(e2.maxHp * SLIP_PITS.levigator.sluiceShare));
});

test('the drawings: the Levigator, the sluices and the grey meres draw without error, and calm under reduced motion', () => {
  const calls = { n: 0 }, ctx = new Proxy({}, { get: (t, k) => k in t ? t[k] : (k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => { calls.n++; }), set: (t, k, v) => { t[k] = v; return true; } });
  for (const st of ['idle', 'windup', 'attack']) for (const e of [{}, { levigatorStarved: true, reduceMotion: true, pack: { attack: 'slipDrag' } }]) drawLevigator(ctx, { k: 0, b: 0, u: 40, s: 1, t: 1.3, p: 0, flip: 1, e, state: st });
  for (const state of ['running', 'broken']) drawCalcineObject(ctx, { kind: 'calcineSlipSluice', x: 3, y: 4, state }, 32, 1000, true);
  drawCalcineGround(ctx, { pits: { meres: SLIP_PITS_LAYOUT[1].meres, grey: [true, false, true, false] } }, 32);
  const rand = () => .4; HOMEWORLD_PAINT.slipClay(ctx, 32, rand); HOMEWORLD_PAINT.slipMere(ctx, 32, rand);
  assert.ok(calls.n > 50);
});

test('the softer Slip Drag (Tim 2026-12-11): its numbers from SLIP_PITS; it hauls toward the engine but stops at a mere\'s brink, a dodge breaks it, and it holds across an exact resume', () => {
  const D = SLIP_PITS.levigator.drag, A = ATTACK_MODULES.slipDrag;
  assert.deepEqual([A.pull, A.active, A.reach, A.brink], [D.pull, D.active, D.reach, true]); assert.ok(D.pull < 2.1, 'softer than it was');
  const { g, s } = atPits('CAL-8'), p = g.player, Lay = SLIP_PITS_LAYOUT[1];
  const drag = (seconds, now = 1e6) => { const e = lev(g), w = g.packWorld(1 / 60, now); let steps = 0, moved = 0;
    for (let i = 0; i < seconds * 60; i++) { const x = p.x, y = p.y; w.pull(e, A.pull / 60, A.reach, A.brink); moved += Math.hypot(p.x - x, p.y - y); steps++;
      assert.notEqual(footprintHazard(g.map, W, p.x, p.y), 'slipMere', `step ${i}: never onto a mere`); calcineTick(g, 1 / 60, now); assert.ok(p.hp > 0); }
    return moved; };
  // from each sluice (each stands over a mere on the line to the berth): hauled toward the edge, never over it
  let hauled = 0;
  for (const q of Lay.sluices) { Object.assign(p, { x: q.x, y: q.y, hp: 50, dodgeUntil: 0 }); const inside = Math.hypot(lev(g).x - q.x, lev(g).y - q.y) <= A.reach, moved = drag(4);
    if (inside) { hauled++; assert.ok(moved > .3, `hauled some way from ${q.x},${q.y}`); } else assert.equal(moved, 0, 'out of its reach'); assert.ok(moved < A.pull * 4 + .01, 'no faster than its pull'); }
  assert.ok(hauled >= 2, 'some sluices stand inside the drag');
  // in the open (on the cross, clear of the meres): hauled the full way toward the engine
  Object.assign(p, { x: 15, y: 21, hp: 50 }); const y0 = p.y; drag(1); assert.ok(y0 - p.y > A.pull * .8, 'the full haul over clay');
  // a dodge breaks it
  Object.assign(p, { x: 15, y: 21, dodgeUntil: 2e6 }); assert.equal(g.packWorld(1 / 60, 1e6).pull(lev(g), A.pull / 60, A.reach, true), false); assert.deepEqual([p.x, p.y], [15, 21]); p.dodgeUntil = 0;
  // a step of the Wayfarer's own into a mere is still a death
  Object.assign(p, { x: Lay.meres[0][0] + 1, y: Lay.meres[0][1] + 1, hp: 50 }); calcineTick(g, 1 / 60, 0); assert.equal(p.hp, 0);
  // exact resume: the engine mid-drag is kept as it was; back again, its drag still stops at the brink
  p.hp = 50; const e = lev(g); e.pack = { ...e.pack, state: 'attack', attack: 'slipDrag', phase: 'active', t: 1 }; const hp = e.hp;
  const { rx, ry } = s.calcine.pits; goTo(g, rx + 1, ry); goTo(g, rx, ry);
  assert.equal(lev(g).hp, hp); assert.ok(lev(g).packAttacks.includes('slipDrag'));
  Object.assign(p, { x: Lay.sluices[1].x, y: Lay.sluices[1].y, hp: 50 }); drag(3);
});
