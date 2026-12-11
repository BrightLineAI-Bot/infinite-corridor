// Sinter's heart, phase 3b (docs/machine-homeworld-story.md Act II, the story goals inside): the Gallery of Kept Faces and Amos's blank
// mask (a Saggar child in the Glaze Market tells its way), the Assayer between its scale-pans and the Mitre Seal, the Kiln Door that
// knows the Seal, the Great Kiln's heat lanes and sentinels, the bridge to the White Mitre's foot (reached and recorded; the Mitre is the
// next phase), the porcelain kestrels that keep the roofs, and the Likeness breaking on the Wayfarer's first blow and re-forming.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, sectionTerrain, walkerTerrainSteps } from '../src/game.ts';
import { LETHAL_KINDS } from '../src/landscape.ts';
import { updatePackMonster } from '../src/monster-pack.ts';
import { createCombatant } from '../src/combat.ts';
import { capitalFootprint, HOMEWORLD_WALKABLE, HOMEWORLD_BLOCKED, MACHINE_HOMEWORLD } from '../src/machine-homeworld.ts';
import { CALCINE, ensureCalcine, beginCalcine, advanceTithe, offerSlipPits, advanceSlip, offerSignalPylons, advancePylons, offerTollhouse, advanceToll, offerSeconds, advanceSeconds, calcineLeads, sinterTarget, likenessAwareness, likenessActive, likenessCracked } from '../src/calcine.ts';
import { SINTER, sinterDistrict, walkableDistrict, sinterStep, kilnDoor, bridgeSection, childSection, kilnWalkable, isMitreSection, sinterPin } from '../src/sinter.ts';
import { SINTER_HEART, panWeights, heavierPan, heatPhase, heatFlare, sweepHeading } from '../src/sinter-heart.ts';
import { sinterSees, scaleWatch } from '../src/sinter-watch.ts';
import { calcineAct, calcineTick, calcineFoeDown } from '../src/calcine-run.ts';
import { drawCalcineObject, drawSinterHeat, drawLikenessCrack, drawAssayer, drawSinterKestrel } from '../src/calcine-render.ts';
import { grantSkin, wearSkin } from '../src/cosmetics.ts';

const W = 32, idx = (x, y) => y * W + x, N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const DONE = { slip: [offerSlipPits, advanceSlip], pylons: [offerSignalPylons, advancePylons], toll: [offerTollhouse, advanceToll], seconds: [offerSeconds, advanceSeconds] };
const journey = (seed, quests = ['slip', 'pylons', 'toll', 'seconds']) => { const s = Object.assign(freshSave(), { seed }); beginCalcine(s, 'wander'); for (const st of ['cages', 'sluice', 'sneak', 'done']) advanceTithe(s, st); for (const q of quests) { DONE[q][0](s, 'dorcas'); DONE[q][1](s, 'done'); } ensureCalcine(s); return s; };
const game = (seed, quests) => { const s = journey(seed, quests), g = new Game(s, 0); return { g, s, c: s.calcine }; };
const goTo = (g, rx, ry) => { g.snapshotArea(); g.rx = rx; g.ry = ry; g.loadArea('overworld', false); return g; };
const obj = (g, id) => g.map.objects.find((o) => o.id === id);
const open = (t) => !!t && !t.blocked && !LETHAL_KINDS.has(t.kind);
const walk = (m, from) => { const go = new Uint8Array(1024), q = [from]; if (!open(m.tiles[from])) return go; go[from] = 1;
  for (let h = 0; h < q.length; h++) { const i = q[h], x = i % W, y = (i - x) / W; for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy, j = idx(nx, ny); if (nx < 0 || ny < 0 || nx >= W || ny >= W || go[j] || !open(m.tiles[j])) continue; if (Math.abs((m.tiles[j].elev || 0) - (m.tiles[i].elev || 0)) > 1) continue; go[j] = 1; q.push(j); } }
  return go; };
const BANNED = /sea|pit|hole|void|abyss|lava|magma|cinder|ember|water|pool|river|gate|sky|star/i;
const tick = (g, n = 1, step = .25) => { for (let i = 0; i < n; i++) { g.save.playSeconds = (Number(g.save.playSeconds) || 0) + step; calcineTick(g, step, 0); } };
const inCity = (g, c) => { const e = c.sinter.entries.gate; goTo(g, e.outer.rx, e.outer.ry); return calcineAct(g, obj(g, 'sinter:way:gate'), 'enter'); };
// The goals walked as the Wayfarer walks them, up to `upTo` ("face", "seal", "bridge").
function goals(g, s, c, upTo) {
  inCity(g, c); goTo(g, c.sinter.gallery.rx, c.sinter.gallery.ry); calcineAct(g, obj(g, 'sinter:amos'), 'look'); if (upTo === 'face') return;
  goTo(g, c.sinter.assay.rx, c.sinter.assay.ry); const A = g.enemies.find((e) => e.id === 'sinter:assayer'); A.hp = 0; A.dead = true; calcineFoeDown(g, A); calcineAct(g, obj(g, 'sinter:seal'), 'take'); if (upTo === 'seal') return;
  const D = kilnDoor(s.seed, c.bearing, c.saggars); goTo(g, D.inner.rx, D.inner.ry); calcineAct(g, obj(g, 'sinter:kiln-door'), 'enter');
  const B = bridgeSection(s.seed, c.bearing); goTo(g, B.rx, B.ry); const f = obj(g, 'sinter:foot'); Object.assign(g.player, { x: f.x, y: f.y }); tick(g, 2);
}

test('ensureCalcine: the Gallery\'s and the Assay\'s sections pinned once, on ground not yet seen where there is any; the goals in order; junk normalised, unknown fields kept, additive', () => {
  const s = journey('CAL-3'), c = s.calcine, S = c.sinter;
  assert.ok(S.gallery?.fresh && S.assay?.fresh); assert.equal(sinterDistrict('CAL-3', c.bearing, S.gallery.rx, S.gallery.ry, c.saggars), 'kept'); assert.equal(sinterDistrict('CAL-3', c.bearing, S.assay.rx, S.assay.ry, c.saggars), 'assay');
  const pinned = JSON.stringify([S.gallery, S.assay]); s.atlas = { ...(s.atlas || {}), [`${S.gallery.rx},${S.gallery.ry}`]: { landscapeVersion: 36 } }; ensureCalcine(s); assert.equal(JSON.stringify([S.gallery, S.assay]), pinned, 'a pin never moves');
  // a journey that has seen the Kept Streets: an unseen one, else any (and then no hall)
  const seenAll = (d) => { const t = journey('CAL-5'); t.calcine.sinter.gallery = null; t.atlas = {}; const kept = capitalFootprint('CAL-5').filter((p) => sinterDistrict('CAL-5', t.calcine.bearing, p.rx, p.ry, t.calcine.saggars) === 'kept');
    for (const p of kept.slice(0, d)) t.atlas[`${p.rx},${p.ry}`] = { landscapeVersion: 36 }; ensureCalcine(t); return { g: t.calcine.sinter.gallery, kept }; };
  const some = seenAll(2); assert.ok(some.g.fresh && !some.kept.slice(0, 2).some((p) => p.rx === some.g.rx && p.ry === some.g.ry));
  const all = seenAll(99); assert.equal(all.g.fresh, false); assert.ok(all.kept.some((p) => p.rx === all.g.rx && p.ry === all.g.ry));
  assert.equal(S.face, false); assert.equal(S.assayer, null); assert.deepEqual(S.weights, [0, 0]); assert.equal(S.seal, false); assert.equal(S.bridge, false);
  Object.assign(S, { entered: true, seal: true, bridge: true, assayer: 'down', weights: [9, 'x'], kiln: { x: 'n' }, mine: 7 }); c.likenessCrack = 12;
  let m = migrateSave(JSON.parse(JSON.stringify(s))).calcine; assert.equal(m.sinter.seal, false, 'no seal before the face'); assert.equal(m.sinter.bridge, false); assert.equal(m.sinter.assayer, null); assert.equal(m.sinter.mine, 7); assert.equal(m.likenessCrack, null, 'no crack without the Likeness');
  S.face = true; S.assayer = 'waiting'; S.weights = [9, 'x']; m = migrateSave(JSON.parse(JSON.stringify(s))).calcine.sinter; assert.deepEqual(m.weights, [SINTER_HEART.assayer.cap, 0]); assert.equal(m.seal, false, 'no seal while it stands');
  S.assayer = 'down'; m = migrateSave(JSON.parse(JSON.stringify(s))).calcine.sinter; assert.equal(m.seal, true); assert.equal(m.bridge, true); assert.equal(m.kiln, null); assert.deepEqual(m.weights, [0, 0]);
  assert.deepEqual(Object.keys(freshSave()).sort(), Object.keys(migrateSave(freshSave())).sort());
});

test('older ground byte-identical: every capital section as phase 3a laid it (pins not fresh), hall ground only on a fresh pin, the Great Kiln only once the Seal is taken, never the Mitre\'s own section, never old ground', () => {
  // digests of every capital section's tiles at commit 59182b517 (phase 3a), every outer quest done
  const BEFORE = { 'CAL-0': '5a2f839afe9de125', 'CAL-4': '84b85b42981a89a3' };
  for (const seed of Object.keys(BEFORE)) {
    const s = journey(seed), S = s.calcine.sinter; S.gallery.fresh = false; S.assay.fresh = false;
    const h = createHash('sha1'); for (const p of capitalFootprint(seed)) h.update(JSON.stringify(sectionTerrain(seed, p.rx, p.ry, 1, walkerTerrainSteps(s, p.rx, p.ry)).tiles));
    assert.equal(h.digest('hex').slice(0, 16), BEFORE[seed], `${seed}: unchanged`);
    const f = journey(seed), F = f.calcine.sinter, c = f.calcine;
    for (const p of capitalFootprint(seed)) { const st = sinterStep(f, p.rx, p.ry), d = sinterDistrict(seed, c.bearing, p.rx, p.ry, c.saggars);
      if (d === 'kiln') assert.equal(st, null, 'the Kiln shut before the Seal');
      const pin = [F.gallery, F.assay].find((q) => q.rx === p.rx && q.ry === p.ry); assert.equal(st?.sinter?.hall || null, pin ? (pin === F.gallery ? 'gallery' : 'assay') : null); }
    Object.assign(F, { entered: true, face: true, assayer: 'down', seal: true }); ensureCalcine(f);
    for (const p of capitalFootprint(seed)) { const st = sinterStep(f, p.rx, p.ry), k = kilnWalkable(seed, c.bearing, p.rx, p.ry, c.saggars); assert.equal(!!st?.sinter?.kiln, k); if (isMitreSection(seed, p.rx, p.ry)) assert.equal(st, null, 'never the Mitre'); }
    const B = bridgeSection(seed, c.bearing); f.atlas = { [`${B.rx},${B.ry}`]: { landscapeVersion: MACHINE_HOMEWORLD.version - 1 } }; assert.equal(sinterStep(f, B.rx, B.ry), null, 'old ground stays as it was');
  }
  for (const f of ['src/sinter.ts', 'src/sinter-heart.ts', 'src/sinter-heart-run.ts']) assert.doesNotMatch(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), /Math\.random/);
});

test('the halls and the Great Kiln: every tile reached by the movement rules, the open lanes too, the bridge\'s top at the Mitre\'s foot; walled toward the districts and the Mitre; kinds known; heat lanes and sentinels bounded', () => {
  let n = 0;
  for (let k = 0; k < 16; k++) {
    const seed = `CAL-${k}`, s = journey(seed), c = s.calcine; Object.assign(c.sinter, { entered: true, face: true, assayer: 'down', seal: true }); ensureCalcine(s);
    const list = [c.sinter.gallery, c.sinter.assay, ...capitalFootprint(seed).filter((p) => kilnWalkable(seed, c.bearing, p.rx, p.ry, c.saggars))];
    for (const p of list) {
      const m = sectionTerrain(seed, p.rx, p.ry, 1, walkerTerrainSteps(s, p.rx, p.ry)), S = m.sinter; assert.ok(S, `${seed} ${p.rx},${p.ry}`); n++;
      let a = -1; for (let i = 0; i < 1024 && a < 0; i++) if (open(m.tiles[i]) && !m.tiles[i].elev) a = i; const go = walk(m, a);
      for (let i = 0; i < 1024; i++) if (open(m.tiles[i])) assert.ok(go[i], `${seed} ${S.district} ${i % W},${(i / W) | 0} reached`);
      for (const [side, v] of Object.entries(S.open)) { const L = m.exits?.[side] ?? 16, i = side === 'north' ? idx(L, 0) : side === 'south' ? idx(L, 31) : side === 'west' ? idx(0, L) : idx(31, L); if (v) assert.ok(go[i], `${seed} lane ${side}`); else assert.equal(m.tiles[i].kind, 'sutureWall'); }
      for (const t of m.tiles) { assert.ok(HOMEWORLD_WALKABLE.includes(t.kind) || HOMEWORLD_BLOCKED.includes(t.kind), t.kind); assert.doesNotMatch(t.kind, BANNED); }
      if (S.district === 'kiln') { assert.ok(S.heat.length <= SINTER.kiln.lanes && S.sentinels.length <= SINTER.kiln.sentinels && S.patrols.length === 0);
        for (const [side, v] of Object.entries(S.open)) { const [dx, dy] = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] }[side]; assert.equal(v, kilnWalkable(seed, c.bearing, p.rx + dx, p.ry + dy, c.saggars)); }
        const B = bridgeSection(seed, c.bearing); assert.equal(!!S.bridge, B.rx === p.rx && B.ry === p.ry);
        if (S.bridge) { const f = S.bridge.foot; assert.ok(go[idx(f.x, f.y)]); assert.equal(m.tiles[idx(f.x, f.y)].elev, 2, 'its top two levels up, over the heat'); } }
      else assert.equal(S.hall, p === c.sinter.gallery ? 'gallery' : 'assay');
    }
  }
  assert.ok(n >= 16 * 10);
});

test('the goals in order: the child tells the Gallery\'s way; Amos\'s blank mask; the Assayer and its Seal; the Kiln Door; the bridge to the Mitre\'s foot; the Journal, the Leads and the compass follow each', () => {
  const seed = 'CAL-1', { g, s, c } = game(seed), S = c.sinter; inCity(g, c);
  const lead = () => calcineLeads(s, { rx: g.rx, ry: g.ry }).find((l) => l.title === 'Sinter');
  assert.match(lead().detail, /Gallery of Kept Faces.*Glaze Market/); assert.equal(lead().at.name, SINTER.names.kept);
  const ch = childSection(seed, c.bearing, c.saggars); goTo(g, ch.rx, ch.ry); const kid = obj(g, 'sinter:child'); assert.ok(kid); assert.ok(calcineAct(g, kid, 'talk').ok); assert.equal(S.child, true);
  assert.deepEqual({ rx: lead().at.rx, ry: lead().at.ry, name: lead().at.name }, { rx: S.gallery.rx, ry: S.gallery.ry, name: SINTER_HEART.names.gallery });
  // the Assay before the face: its pans and nothing else
  goTo(g, S.assay.rx, S.assay.ry); assert.equal(g.enemies.find((e) => e.id === 'sinter:assayer'), undefined); assert.equal(obj(g, 'sinter:seal'), undefined); assert.equal(g.map.objects.filter((o) => o.kind === 'sinterPan').length, 2);
  goTo(g, S.gallery.rx, S.gallery.ry); assert.ok(obj(g, 'sinter:gallery')); const r = calcineAct(g, obj(g, 'sinter:amos'), 'look'); assert.ok(r.ok); assert.match(r.message, /blank.*warm.*Mitre/s);
  assert.equal(S.face, true); assert.equal(S.assayer, 'waiting'); assert.ok(s.narrative.journal.some((q) => q.recordId === 'calcine:sinter-face'));
  assert.match(lead().detail, /Assayer/); assert.deepEqual({ rx: lead().at.rx, ry: lead().at.ry }, { rx: S.assay.rx, ry: S.assay.ry });
  // the Kiln Door before the Seal: shut
  const D = kilnDoor(seed, c.bearing, c.saggars); goTo(g, D.inner.rx, D.inner.ry); const shut = obj(g, 'sinter:kiln-door'); assert.ok(shut); assert.equal(shut.state, 'shut'); assert.equal(calcineAct(g, shut, 'enter').ok, false); assert.equal(g.rx, D.inner.rx);
  // the Assayer, then the Seal
  goTo(g, S.assay.rx, S.assay.ry); const A = g.enemies.find((e) => e.id === 'sinter:assayer'); assert.ok(A); assert.equal(A.kind, 'assayer'); assert.equal(A.assayPans.length, 2);
  assert.equal(obj(g, 'sinter:seal'), undefined); A.hp = 0; A.dead = true; assert.ok(calcineFoeDown(g, A)); assert.equal(S.assayer, 'down'); const seal = obj(g, 'sinter:seal'); assert.equal(seal.state, 'free');
  assert.ok(calcineAct(g, seal, 'take').ok); assert.equal(S.seal, true); assert.ok(s.narrative.journal.some((q) => q.recordId === 'calcine:sinter-seal'));
  assert.match(lead().detail, /Kiln Door|bridge/); assert.deepEqual({ rx: lead().at.rx, ry: lead().at.ry }, D.inner);
  // through the door; the Kiln's sections join each other, never the Mitre's
  goTo(g, D.inner.rx, D.inner.ry); const door = obj(g, 'sinter:kiln-door'); assert.equal(door.state, 'open'); assert.ok(calcineAct(g, door, 'enter').ok);
  assert.deepEqual({ rx: g.rx, ry: g.ry }, D.kiln); assert.equal(g.map.sinter.district, 'kiln'); assert.ok(obj(g, 'sinter:kiln-out')); assert.ok(g.enemies.filter((e) => e.sinterRole === 'sentinel').length >= 1);
  const B = bridgeSection(seed, c.bearing); assert.deepEqual({ rx: lead().at.rx, ry: lead().at.ry }, { rx: B.rx, ry: B.ry });
  goTo(g, B.rx, B.ry); const f = obj(g, 'sinter:foot'); assert.ok(f); assert.equal(f.state, 'far');
  Object.assign(g.player, { x: 16, y: 16 }); tick(g, 2); assert.equal(S.bridge, false, 'not from the bottom of it');
  Object.assign(g.player, { x: f.x, y: f.y }); tick(g, 2); assert.equal(S.bridge, true); assert.ok(s.narrative.journal.some((q) => q.recordId === 'calcine:sinter-bridge')); assert.match(lead().detail, /Mitre's foot/);
  assert.equal(c.mitre?.entered ?? false, false, 'the Mitre is the next phase');
  // back out through the door
  const D2 = kilnDoor(seed, c.bearing, c.saggars); goTo(g, D2.kiln.rx, D2.kiln.ry); assert.ok(calcineAct(g, obj(g, 'sinter:kiln-out'), 'leave').ok); assert.deepEqual({ rx: g.rx, ry: g.ry }, D2.inner);
});

test('crossings: from a district never into the Great Kiln; inside it, on into its own sections, never into the Mitre\'s', async () => {
  const { sinterCrossing } = await import('../src/sinter-run.ts');
  const seed = 'CAL-2', { g, s, c } = game(seed); goals(g, s, c, 'seal');
  const D = kilnDoor(seed, c.bearing, c.saggars), [ddx, ddy] = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] }[D.side];
  goTo(g, D.inner.rx, D.inner.ry); assert.equal(sinterCrossing(g, { x: 16, y: 16 }, ddx, ddy), true, 'the wall, not the door');
  goTo(g, D.kiln.rx, D.kiln.ry); const steps = [[0, -1], [0, 1], [-1, 0], [1, 0]]; let on = 0, mitre = 0;
  for (const [dx, dy] of steps) { const tx = g.rx + dx, ty = g.ry + dy, refused = sinterCrossing(g, { x: 16, y: 16 }, dx, dy);
    if (isMitreSection(seed, tx, ty)) { mitre++; assert.equal(refused, true); assert.match(g.message, /no stair/); }
    else assert.equal(refused, !kilnWalkable(seed, c.bearing, tx, ty, c.saggars)); if (!refused) on++; }
  assert.ok(on >= 1);
});

test('the Assayer: the heavier pan comes down (weights and the Assayer; the Wayfarer weighs nothing), then the floor tilts toward it; the Counterweight goes on the pan nearer the Wayfarer; at most the cap; its own pan never fells it', () => {
  const A = SINTER_HEART.assayer, pans = A.pans;
  assert.deepEqual(panWeights(pans, [0, 0], { x: 0, y: 0 }), [0, 0]); assert.deepEqual(panWeights(pans, [1, 2], pans[0]), [A.weight + A.self, 2 * A.weight]);
  assert.equal(heavierPan(pans, [0, 2], pans[0]), 0, 'the Assayer on a pan outweighs one weight'); assert.equal(heavierPan(pans, [0, 3], pans[0]), 1);
  assert.equal(heavierPan(pans, [0, 0], { x: 0, y: 0 }, 0), 1); assert.equal(heavierPan(pans, [0, 0], { x: 0, y: 0 }, 1), 0, 'level: the other one');
  const mk = (weights, player) => { const hurts = [], pulls = []; const p = { x: player.x, y: player.y, hp: 1e9 };
    const w: any = { player: p, dt: 1 / 30, now: 0, enemies: [], fx: [], playerVelocity: { x: 0, y: 0 }, open: () => true, tileOpen: () => true, los: () => true, move() { return true; }, hurt(e, n, o) { hurts.push(o?.source); return true; }, slow() {}, push() { return true; }, pull(src) { pulls.push({ x: src.x, y: src.y }); return true; }, poison() {}, stun() {}, addEffect() {}, effects: () => [], elevation: () => 0 };
    const e = createCombatant('assayer', 16, 11, true, []); Object.assign(e, { id: 'sinter:assayer', aggro: true, assayPans: pans.map((q) => ({ ...q })), assayWeights: weights }); e.maxHp = e.hp = 1000; w.enemies.push(e);
    return { w, e, hurts, pulls, p }; };
  for (const id of ['assayWeigh', 'assayCounter', 'assayBeam']) assert.ok(createCombatant('assayer', 0, 0, true, []).packAttacks.includes(id), id);
  // drive one Weighing by hand through the pack's own start and run (the module's rules)
  const { w, e, hurts, pulls } = mk([0, 2], pans[1]); e.pack = e.pack || {}; let seen = null;
  for (let t = 0; t < 900 && !seen; t++) { w.now += w.dt * 1000; updatePackMonster(e, w); if (e.pack?.attack === 'assayWeigh' && e.pack.tele?.type === 'circle') seen = { ...e.pack.tele }; }
  assert.ok(seen, 'a Weighing begins'); assert.deepEqual({ x: seen.x, y: seen.y }, pans[1], 'the heavier pan is marked');
  for (let t = 0; t < 200 && e.pack?.attack === 'assayWeigh'; t++) { w.now += w.dt * 1000; updatePackMonster(e, w); }
  assert.ok(hurts.includes('assayWeigh'), 'the Wayfarer on it is struck'); assert.ok(pulls.length > 0 && pulls.every((q) => q.x === pans[1].x && q.y === pans[1].y), 'the floor tilts toward it');
  // its own pan: weighed too, never felled by it
  const own = mk([0, 0], { x: 30, y: 30 }); Object.assign(own.e, { x: pans[0].x, y: pans[0].y, assayLast: 1 }); own.e.hp = 2; for (let t = 0; t < 900; t++) { own.w.now += own.w.dt * 1000; updatePackMonster(own.e, own.w); }
  assert.ok(own.e.hp >= 1);
  // the Counterweight: on the pan nearer the Wayfarer; none past the cap
  const cw = mk([0, 0], { x: pans[0].x, y: pans[0].y }); let drop = null; for (let t = 0; t < 1200 && drop === null; t++) { cw.w.now += cw.w.dt * 1000; updatePackMonster(cw.e, cw.w); if (Number.isInteger(cw.e.assayDrop)) drop = cw.e.assayDrop; }
  assert.equal(drop, 0); const full = mk([2, 1], { x: pans[0].x, y: pans[0].y }); for (let t = 0; t < 1200; t++) { full.w.now += full.w.dt * 1000; updatePackMonster(full.e, full.w); assert.notEqual(full.e.pack?.attack, 'assayCounter'); }
});

test('the Assay in play: weights set and tipped by hand, kept in the save; the Assayer, its weights and its health resume exactly after a reload', () => {
  const seed = 'CAL-6', { g, s, c } = game(seed); goals(g, s, c, 'face'); goTo(g, c.sinter.assay.rx, c.sinter.assay.ry);
  const A = g.enemies.find((e) => e.id === 'sinter:assayer'); assert.ok(A); A.assayDrop = 1; tick(g, 1); A.assayDrop = 1; tick(g, 1); A.assayDrop = 0; tick(g, 1); A.assayDrop = 0; tick(g, 1);
  assert.deepEqual(c.sinter.weights, [1, 2], 'never past the cap'); assert.equal(g.map.objects.filter((o) => o.kind === 'sinterWeight').length, 3); assert.deepEqual(A.assayWeights, [1, 2]);
  const wt = g.map.objects.find((o) => o.kind === 'sinterWeight' && o.pan === 1); assert.ok(calcineAct(g, wt, 'tip').ok); assert.deepEqual(c.sinter.weights, [1, 1]); assert.equal(g.map.objects.filter((o) => o.kind === 'sinterWeight').length, 2);
  A.hp = Math.round(A.maxHp * .4); const hp = A.hp; g.snapshotArea();
  const s2 = migrateSave(JSON.parse(JSON.stringify(s))), g2 = new Game(s2, 0); goTo(g2, c.sinter.assay.rx, c.sinter.assay.ry);
  const B = g2.enemies.find((e) => e.id === 'sinter:assayer'); assert.ok(B); assert.equal(B.hp, hp); assert.deepEqual(s2.calcine.sinter.weights, [1, 1]); assert.equal(g2.map.objects.filter((o) => o.kind === 'sinterWeight').length, 2);
  assert.equal(s2.narrative.journal.filter((q) => q.recordId === 'calcine:sinter-assayer').length, 1, 'its words once');
});

test('porcelain kestrels: on the roofs, a few a section, within the actor bound; they see only a Wayfarer on their own roof; their heads turn by play-seconds', () => {
  const { g, c } = game('CAL-1'); inCity(g, c);
  let sections = 0;
  for (const p of capitalFootprint('CAL-1').filter((q) => walkableDistrict(sinterDistrict('CAL-1', c.bearing, q.rx, q.ry, c.saggars))).slice(0, 18)) {
    goTo(g, p.rx, p.ry); const D = g.map.sinter.district, ks = g.enemies.filter((e) => e.sinterRole === 'kestrel'); sections++;
    assert.ok(ks.length <= SINTER_HEART.kestrels.per[D]); for (const k of ks) { assert.equal(k.kind, SINTER_HEART.kestrels.kind); assert.ok((g.map.tiles[idx(Math.round(k.x), Math.round(k.y))].elev || 0) >= 1, 'on a roof'); assert.equal(k.sinterWatch.roof, true); }
    assert.ok(g.enemies.filter((e) => e.sinterWatch).length <= 8, 'at most 8 watchers a section');
  }
  assert.ok(sections >= 10);
  const watch = scaleWatch({}, SINTER_HEART.kestrels.watch, null), e = { x: 10, y: 10 }, h = { x: 1, y: 0 };
  assert.equal(sinterSees(watch, e, { x: 12, y: 10 }, h, 2, 2, () => true), true, 'on its roof');
  assert.equal(sinterSees(watch, e, { x: 12, y: 10 }, h, 2, 0, () => true), false, 'never down into the street');
  assert.equal(sinterSees(watch, e, { x: 10.5, y: 10 }, h, 2, 0, () => true), false, 'not even close below');
  assert.equal(sinterSees(scaleWatch({}, SINTER.districts.gate.watch, null), e, { x: 12, y: 10 }, h, 0, 0, () => true), true, 'a street patrol still sees the street');
  const a = sweepHeading(1, 10, 0, SINTER_HEART.kestrels.sweep), b = sweepHeading(1, 10, 0, SINTER_HEART.kestrels.sweep, { x: 0, y: 0 }), c2 = sweepHeading(1, 11, 0, SINTER_HEART.kestrels.sweep);
  assert.deepEqual(a, b); assert.notDeepEqual(a, c2); assert.ok(Math.abs(Math.hypot(a.x, a.y) - 1) < 1e-9);
});

test('the Great Kiln\'s heat: lanes warn, then burn, by play-seconds; a burn strikes the Wayfarer on the ground once a flare, never up on the bridge; the sentinels ring the Kiln\'s bells', () => {
  const H = SINTER_HEART.kiln.heat, L = { axis: 'y', at: 5, phase: 0 };
  assert.equal(heatPhase(L, 0), 'warn'); assert.equal(heatPhase(L, H.warn + .1), 'burn'); assert.equal(heatPhase(L, H.warn + H.burn + .1), null); assert.equal(heatPhase(L, H.period), 'warn'); assert.equal(heatFlare(L, H.period * 3 + .5), 3);
  const seed = 'CAL-4', { g, s, c } = game(seed); goals(g, s, c, 'seal'); const D = kilnDoor(seed, c.bearing, c.saggars); goTo(g, D.inner.rx, D.inner.ry); calcineAct(g, obj(g, 'sinter:kiln-door'), 'enter');
  const lane = g.map.sinter.heat[0]; let x = 16, y = 16; if (lane.axis === 'y') y = lane.at; else x = lane.at;
  let spot = null; for (let k = 0; k < 32 && !spot; k++) { const tx = lane.axis === 'y' ? k : x, ty = lane.axis === 'y' ? y : k; const t = g.map.tiles[idx(tx, ty)]; if (open(t) && !t.elev && !g.map.sinter.heat.some((q) => q !== lane && (q.axis === 'y' ? ty : tx) === q.at)) spot = { x: tx, y: ty }; }
  assert.ok(spot); for (const e of g.enemies) { e.dead = true; e.hp = 0; } g.enemies = [];
  const hp0 = g.player.hp = 1e6; Object.assign(g.player, spot, { invulnerableUntil: 0 }); g.save.maxHp = 100;
  let flares = 0; const seenFlare = new Set(); for (let i = 0; i < Math.round(H.period * 2 / .2); i++) { g.save.playSeconds += .2; calcineTick(g, .2, 0); g.player.invulnerableUntil = 0; if (heatPhase(lane, g.save.playSeconds) === 'burn') seenFlare.add(heatFlare(lane, g.save.playSeconds)); }
  flares = seenFlare.size; assert.ok(flares >= 1); assert.equal(hp0 - g.player.hp, flares * Math.ceil(100 * H.hurt), 'once a flare');
  // the bridge's top: no heat
  const B = bridgeSection(seed, c.bearing); goTo(g, B.rx, B.ry); g.enemies = []; const f = g.map.sinter.bridge.foot; const hp1 = g.player.hp; Object.assign(g.player, { x: f.x, y: f.y });
  for (let i = 0; i < 60; i++) { g.save.playSeconds += .2; calcineTick(g, .2, 0); } assert.equal(g.player.hp, hp1);
  // a sentinel's sight rings the Kiln's bells (city-wide before the Pylons: here the Pylons are done, so the Kiln's own)
  goTo(g, D.kiln.rx, D.kiln.ry); const sen = g.enemies.find((e) => e.sinterRole === 'sentinel'); assert.ok(sen); sen.aggro = true; tick(g, 1);
  assert.ok(c.sinter.alarm.kiln?.level >= 1); assert.equal(Object.keys(c.sinter.alarm).length, 1);
});

test('the Likeness breaks on the Wayfarer\'s first blow that lands and re-forms after a while: the watchers see as without it meanwhile; shown on the ground; kept over a reload', () => {
  const s = journey('CAL-8', ['slip', 'pylons', 'toll', 'seconds']); s.calcine.likeness = true; ensureCalcine(s); grantSkin(s, CALCINE.likeness.skin); wearSkin(s, 'armour', CALCINE.likeness.skin);
  const g = new Game(s, 0); assert.equal(likenessActive(s), true); assert.equal(likenessAwareness(s).zone, CALCINE.likeness.zone);
  const foe = createCombatant('ashenHound', g.player.x + 1, g.player.y, false, []); foe.id = 'test:foe'; g.enemies.push(foe);
  g.save.playSeconds = 100; g.landHit(foe, 5); assert.equal(s.calcine.likenessCrack, 100); assert.equal(likenessCracked(s), true); assert.equal(likenessActive(s), false); assert.deepEqual({ ...likenessAwareness(s) }, { zone: 1, cone: 1 }); assert.match(g.message, /Likeness cracks/);
  g.landHit(foe, 5); assert.equal(s.calcine.likenessCrack, 100, 'once broken, it stays broken until it re-forms');
  let n = 0; const ctx: any = new Proxy({}, { get: (_t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (...a: any[]) => { n++; for (const v of a) if (typeof v === 'number') assert.ok(Number.isFinite(v)); } : undefined, set: () => true });
  drawLikenessCrack(ctx, g.player, 32, .3); assert.ok(n > 0);
  const s2 = migrateSave(JSON.parse(JSON.stringify(s))); assert.equal(s2.calcine.likenessCrack, 100); assert.equal(likenessCracked(s2), true);
  g.save.playSeconds = 100 + CALCINE.likeness.reform - 1; calcineTick(g, .1, 0); assert.equal(likenessActive(s), false);
  g.save.playSeconds = 100 + CALCINE.likeness.reform + .1; g.message = ''; calcineTick(g, .1, 0); assert.equal(s.calcine.likenessCrack, null); assert.equal(likenessActive(s), true); assert.match(g.message, /closes over you again/);
  // the checkpoint's posts: blind with it whole, watching with it broken
  const { g: h, c } = game('CAL-8'); c.likeness = true; ensureCalcine(h.save); grantSkin(h.save, CALCINE.likeness.skin); wearSkin(h.save, 'armour', CALCINE.likeness.skin); inCity(h, c);
  const post = h.enemies.find((e) => String(e.id).startsWith('sinter:post:')); assert.equal(post.sinterWatch.blind, true);
  h.save.calcine.likenessCrack = Number(h.save.playSeconds) || 0; tick(h, 1); assert.equal(post.sinterWatch.blind, false);
});

test('the drawings: the Gallery, the blank mask, the child, the pans, the weights, the Seal, the Kiln Door, the Mitre\'s foot, the heat lanes, the Assayer and a kestrel draw with finite numbers only', () => {
  let n = 0; const ctx: any = new Proxy({}, { get: (_t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (...a: any[]) => { n++; for (const v of a) if (typeof v === 'number') assert.ok(Number.isFinite(v), String(k)); } : undefined, set: () => true });
  const kinds = [['sinterGallery', { span: [8, 23], wallY: 6, masks: 16 }], ['sinterMask', { state: 'warm' }], ['sinterMask', { state: 'found' }], ['sinterChild', { state: 'hiding' }], ['sinterChild', { state: 'gone' }], ['sinterPan', { radius: 2.2 }], ['sinterWeight', {}], ['sinterSeal', { state: 'free' }], ['sinterSeal', { state: 'taken' }], ['sinterKilnDoor', { state: 'shut' }], ['sinterKilnDoor', { state: 'open' }], ['sinterFoot', { state: 'reached', lift: .68 }]];
  for (const [kind, extra] of kinds) { const before = n; drawCalcineObject(ctx, { kind, x: 10, y: 10, ...extra }, 32, 1234, false); drawCalcineObject(ctx, { kind, x: 10, y: 10, ...extra }, 32, 1234, true); assert.ok(n > before, kind); }
  drawSinterHeat(ctx, { heat: [{ axis: 'x', at: 5, phase: 0 }, { axis: 'y', at: 9, phase: 2 }] }, 32, 3.3, heatPhase);
  for (const state of ['idle', 'windup', 'attack']) { const q = { k: 10, b: 20, u: 30, t: 1.2, flip: 1, e: {}, state }; drawAssayer(ctx, q); drawSinterKestrel(ctx, q); }
  assert.ok(n > 100);
});
