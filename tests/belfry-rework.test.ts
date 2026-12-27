// The Wandering Belfry rework (2026-12-27, Tim: "shorter staggers... it carries on functioning more or less normally", "broken legs must
// show damage... a rickety frame like a stilt", "only one leg is breakable at a time", "its own arena"): the leg under strain (only it
// takes part damage, the strain moving on), the short flinch, the stilts (no Nave Stamp, a little more damage where struck), no kneel
// from broken legs; part-break.ts's `open` mask and brokenPartStruck; its domain past ring 1000 (the Square of Fallen Bells); its
// hunt-board row; both views drawing the strain and the stilts within budget.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, beast, run } from './pachy-harness.ts';
import { BELFRY, BELFRY_PARTS, BELFRY_KIND, BELFRY_ID, BELFRY_YOKE } from '../src/belfry.ts';
import { belfryRunOf, resetBelfryRuntime, exposeNext, belfryOpenParts, stampLeg, moveAllowed } from '../src/belfry-moves.ts';
import { partsOf, partStruck, brokenPartStruck, partBroken, partAt } from '../src/part-break.ts';
import { createBelfryPose, belfryPose, BEL_MAT, BEL_STRIDE } from '../src/belfry-rig.ts';
import { drawBelfry, drawBelfryGround } from '../src/belfry-render.ts';
import { belfryMesh, createBelfryTrack, sampleBelfry, BELFRY_CV, BELFRY_SKELETON } from '../src/close-view-beast-belfry.ts';
import { BEAST_SLOT } from '../src/close-view-beast-rig.ts';
import { FAR_DOMAINS, farDomainCentre, openFarQuest } from '../src/far-realms.ts';
import { domainReach } from '../src/far-domains.ts';
import { DOMAIN_LOOKS, domainKinds } from '../src/domain-looks.ts';
import { WORLD_BEASTS, worldBeastFor } from '../src/world-beasts.ts';
import { isLandscapeKind } from '../src/landscape.ts';
import { drawLandscapeTile } from '../src/landscape-render.ts';
import { ATLAS_TILE_COLORS } from '../src/atlas-colors.ts';
import { HUNTS, huntable, huntMajor, huntGate } from '../src/hunts.ts';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';

const noRandom = (fn) => { const r = Math.random; Math.random = () => { throw new Error('Math.random in the Belfry'); }; try { return fn(); } finally { Math.random = r; } };
function world(player = { x: 16, y: 20 }) { const w: any = arena({ size: 32, player }); w.width = 32; return w; }
function belIn(w, o: any = {}) { const e: any = beast(w, BELFRY_KIND, { id: o.id || 'B', x: o.x ?? 16, y: o.y ?? 12, hp: o.hp ?? 10000, damage: 100 }); if (o.moves) e.packAttacks = o.moves; e.belYaw = o.yaw ?? Math.PI / 2; return e; }
const legAt = (e, i) => partAt(BELFRY_PARTS, i, e.x, e.y, e.belYaw, { x: 0, y: 0 });

test('part-break.ts: the `open` mask names the parts a blow can reach; brokenPartStruck finds the broken part beside her', () => {
  const T = Object.freeze({ id: 'toy', version: 1, meleeReach: 1.5, partReach: .5, parts: Object.freeze([{ id: 'a', tag: 'leg', share: .1, at: [1, 0], radius: .5, reach: 'ground' }, { id: 'b', tag: 'leg', share: .1, at: [-1, 0], radius: .5, reach: 'ground' }]) });
  const e: any = { maxHp: 1000, hp: 1000 }; partsOf(e, T);
  assert.equal(partStruck(T, e, 0, 0, 0, { x: 1.8, y: 0 }, false, 1), 0, 'all open by default');
  assert.equal(partStruck(T, e, 0, 0, 0, { x: 1.8, y: 0 }, false, 1, 2), -1, 'part a closed: the body takes it');
  assert.equal(partStruck(T, e, 0, 0, 0, { x: -1.8, y: 0 }, false, 1, 2), 1, 'part b open');
  assert.equal(brokenPartStruck(T, e, 0, 0, 0, { x: 1.8, y: 0 }, false, 1), -1, 'nothing broken'); e.parts.mask = 1;
  assert.equal(brokenPartStruck(T, e, 0, 0, 0, { x: 1.8, y: 0 }, false, 1), 0, 'beside the broken part'); assert.equal(brokenPartStruck(T, e, 0, 0, 0, { x: 1.8, y: 0 }, true, 1), -1, 'not from above');
});

test('the leg under strain: exactly one leg is exposed; only it takes part damage, wherever else she strikes; the strain moves after `every` s and after a break', () => noRandom(() => {
  const w = world(), e = belIn(w); run(w, .2); const r = belfryRunOf(e); r.gap = 99;
  assert.ok(Number.isInteger(r.exp) && r.exp >= 0 && r.exp < 4, `exposed ${r.exp}`); assert.equal(e.belExposed, r.exp, 'the pose carries it');
  assert.equal(belfryOpenParts(r), (1 << r.exp) | (1 << BELFRY_YOKE));
  const beside = (i) => { const P = legAt(e, i), dx = P.x - e.x, dy = P.y - e.y, m = Math.hypot(dx, dy); Object.assign(w.player, { x: P.x + dx / m * .8, y: P.y + dy / m * .8 }); }; // just outside the leg, away from the body
  const other = (r.exp + 1) % 4; r.expT = 99;
  for (let i = 0; i < 30; i++) { beside(other); e.hp -= 100; run(w, 1 / 30); } assert.ok(!partBroken(e, other) && (e.parts.dealt[other] || 0) === 0, 'a leg not exposed takes nothing');
  const X = r.exp;
  for (let i = 0; i < 13 && !partBroken(e, X); i++) { beside(X); e.hp -= 100; run(w, 1 / 30); } assert.ok(partBroken(e, X), 'the exposed leg breaks at its share');
  assert.ok(e.belRun.stagger > 0 && e.belRun.stagger <= BELFRY.breaks.stagger + 1e-9 && BELFRY.breaks.stagger < 1, `a short flinch (${BELFRY.breaks.stagger} s)`);
  assert.equal(e.belExposed, -1, 'no leg glows while it flinches'); run(w, BELFRY.expose.after + .1);
  assert.ok(r.exp >= 0 && r.exp !== X && !partBroken(e, r.exp), `the strain moved on to leg ${r.exp}`); assert.ok(w.said.includes(BELFRY.text.expose));
  const was = r.exp; r.expT = .05; run(w, .2); assert.notEqual(r.exp, was, 'and moves on after a while'); assert.ok(r.expT > BELFRY.expose.every - 1);
}));

test('the strain is hashed (the same each time, no Math.random), never a broken leg, and -1 once every leg is broken; a reload keeps it', () => noRandom(() => {
  const seq = () => { const w = world(), e = belIn(w, { id: 'S' }); run(w, .1); const r = belfryRunOf(e), out = [r.exp]; for (let i = 0; i < 8; i++) out.push(exposeNext(e, r)); return out; };
  const a = seq(); assert.deepEqual(a, seq()); assert.ok(new Set(a).size >= 3, a.join()); for (let i = 1; i < a.length; i++) assert.notEqual(a[i], a[i - 1], 'it moves');
  const w = world(), e = belIn(w); run(w, .1); const r = belfryRunOf(e); partsOf(e, BELFRY_PARTS); e.parts.mask = 1 | 4 | 8; for (let i = 0; i < 4; i++) assert.equal(exposeNext(e, r), 1, 'only leg 1 is left');
  e.parts.mask = 15; assert.equal(exposeNext(e, r), -1); assert.equal(belfryOpenParts(r), 1 << BELFRY_YOKE);
  const w2 = world(), g = belIn(w2, { id: 'R' }); run(w2, .1); const rg = belfryRunOf(g); rg.exp = 2; rg.expT = 7;
  const back = JSON.parse(JSON.stringify(g)); resetBelfryRuntime(back); assert.equal(back.belRun.exp, 2); assert.equal(back.belRun.expT, 7);
}));

test('the stilts: a blow struck at a broken leg takes `taken` of itself; never the last point of its health', () => {
  const w = world(), e = belIn(w); run(w, .2); const r = belfryRunOf(e); r.gap = 99; partsOf(e, BELFRY_PARTS); e.parts.mask = 2; r.exp = 0; r.expT = 99; run(w, 1 / 30);
  const P = legAt(e, 1); Object.assign(w.player, { x: P.x - .8, y: P.y }); const h0 = e.hp; e.hp -= 100; run(w, 1 / 30);
  assert.equal(h0 - e.hp, Math.round(100 * BELFRY.breaks.taken), `${h0 - e.hp} taken`); assert.ok(BELFRY.breaks.taken > 1 && BELFRY.breaks.taken <= 1.5, 'a bit more');
  Object.assign(w.player, { x: 16, y: 25 }); const h1 = e.hp; e.hp -= 100; run(w, 1 / 30); assert.equal(h1 - e.hp, 100, 'ranged: as dealt');
  Object.assign(w.player, { x: P.x - .8, y: P.y }); e.hp = 3; r.hpLast = 3; e.hp = 1.5; run(w, 1 / 30); assert.ok(e.hp >= 1, 'the bonus never fells it');
});

test('on stilts it walks and fights on: no kneel from broken legs (only half health), no Nave Stamp from a stilt, and every other move still comes', () => noRandom(() => {
  const w = world({ x: 16, y: 18 }), e = belIn(w, { hp: 1e6 }); run(w, .2); partsOf(e, BELFRY_PARTS); e.parts.mask = 15; const seen = new Set();
  run(w, 70, (t) => { w.player.x = 16 + Math.sin(t * .5) * 5; w.player.y = 19 + Math.cos(t * .35) * 4; if (e.belMove) seen.add(e.belMove); });
  assert.ok(!e.belRun.kneel, 'four stilts, still standing'); assert.ok(!seen.has('belStamp'), 'no stilt stamps'); assert.equal(stampLeg(e, w.player), -1);
  for (const id of ['belToll', 'belMasonry', 'belChoir', 'belInhale']) assert.ok(seen.has(id), `${id} still comes (${[...seen]})`); assert.ok(w.hurts.length > 5, 'and lands');
  const q = world({ x: 16, y: 29 }), b = belIn(q, { x: 16, y: 4 }); partsOf(b, BELFRY_PARTS); b.parts.mask = 15; belfryRunOf(b).gap = 99; run(q, 3); assert.ok(b.y - 4 > 1.5, `it walks on its stilts (${(b.y - 4).toFixed(2)} tiles in 3 s)`);
  const h = world(), k = belIn(h, { hp: 1000 }); run(h, .2); k.hp = 499; run(h, .5); assert.ok(k.belRun.kneel && moveAllowed(k, k.belRun, 'belFlail', h.player), 'half health still kneels it');
}));

test('the rig: a broken leg is a stump, a timber frame and an iron shoe; the crooked spire; the heavy roll; the strain in the pose', () => {
  const P = createBelfryPose(), base = { kind: 'belfry', x: 10, y: 10, belYaw: Math.PI / 2, belGait: .25, belWalk: 1, belBroken: 4, belExposed: 0, belExposeK: 1 };
  belfryPose(base, 0, P, 1); const o = (k) => k * BEL_STRIDE;
  assert.equal(P.b[o(7) + 9], BEL_MAT.frame); assert.equal(P.b[o(8) + 9], BEL_MAT.iron); assert.ok(P.b[o(7) + 7] > .5, 'a tall frame'); assert.ok(P.b[o(8) + 2] < .3, 'its shoe on the ground');
  assert.ok(P.b[o(19) + 10] > 0, 'the spire leans'); assert.equal(P.exposed, 0); assert.equal(P.exposeK, 1);
  assert.ok(Math.abs(P.lean) > .01, 'it rolls as it walks'); const nave = P.b[o(12)], spire = P.b[o(19)], foot = P.b[o(2)]; void foot; assert.ok(Math.abs(spire - nave) > Math.abs(P.lean) * 3, 'higher blocks roll further');
  belfryPose({ ...base, belExposed: 2 }, 0, P, 1); assert.equal(P.exposed, -1, 'a broken leg is never the one shown under strain');
});

const mockCtx = () => { const n = () => {}; return new Proxy({ globalAlpha: 1, setLineDash: n }, { get: (o, k) => (k in o ? o[k] : typeof k === 'string' && /^(save|restore|beginPath|moveTo|lineTo|arc|ellipse|fill|stroke|closePath|fillRect|strokeRect|translate|rotate|scale|setLineDash|quadraticCurveTo)$/.test(k) ? n : o[k]), set: (o, k, v) => { o[k] = v; return true; } }); };
test('both views draw the strain and the stilts: no Math.random, within the triangle budgets, the strain bone on the exposed knee', () => noRandom(() => {
  const w = world(), e = belIn(w, { hp: 1000 }); run(w, .3); partsOf(e, BELFRY_PARTS); e.parts.mask = 4 | 8; const r = belfryRunOf(e); r.exp = 1; r.expT = 99; run(w, 1);
  assert.equal(e.belExposed, 1); for (const pres of [{}, { reduceMotion: true }]) { assert.equal(drawBelfry(mockCtx(), e, 48, w.now, 0, 0, pres), true); drawBelfryGround(mockCtx(), e, 48, w.now, { quiet: !!pres.reduceMotion }); }
  for (const tier of ['full', 'balanced', 'low']) { const m = belfryMesh(tier); assert.ok(m.triangles <= BELFRY_CV.triangles[tier] && m.triangles <= BEAST_SLOT.triangles[tier], `${tier} ${m.triangles}`); }
  assert.ok(BELFRY_SKELETON.count <= BEAST_SLOT.maxBones);
  const tr = createBelfryTrack(), f = sampleBelfry(tr, e, { now: 1000, x: e.x + .5, y: e.y + .5, z: 0, scale: 1, tier: 'full' }), I = BELFRY_SKELETON.index;
  assert.ok(f.emitK[1] > .3, 'the cracks glow'); assert.ok(tr.pose.scl[I.strain] > .1); assert.ok(tr.pose.scl[I.stiltBL] > .1 && tr.pose.scl[I.stiltBR] > .1 && tr.pose.scl[I.stiltFL] < .01);
  assert.ok(tr.pose.scl[I.kneeBL] < .01 && tr.pose.scl[I.footBR] < .01, 'their stone knees and feet are gone');
}));

// ------------------------------------------------------------------------------------------------ its domain past ring 1000
const seed = 'BEL-DOMAIN';
const fresh = () => { const s: any = freshSave(); s.seed = seed; s.perception = { ...(s.perception || {}), aperture: 1e6 }; return s; };
const load = (save, rx, ry) => { const g: any = new Game(save, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld'); return g; };
test('its domain, the Square of Fallen Bells: far out, its own tiles, a square sunk floor ringed by fallen bells and belfry piers, every gate and open tile reached, only its beast', () => {
  const D = FAR_DOMAINS.belfry, c = farDomainCentre(seed, BELFRY_ID), d = Math.hypot(c.rx, c.ry); assert.equal(D.beast, BELFRY_ID); assert.ok(WORLD_BEASTS[BELFRY_ID]);
  assert.ok(d >= D.min - 1 && d <= D.min + D.span + 1, `${d}`); assert.ok(D.name && D.arrive && D.quest && D.comes && D.waiting && D.found);
  const K = domainKinds(BELFRY_ID), L = DOMAIN_LOOKS.belfry; for (const k of [K.ground, K.floor, K.scatter, K.feature, K.thicket]) { assert.ok(isLandscapeKind(k), k); assert.ok(ATLAS_TILE_COLORS[k], k); }
  assert.equal(L.square, true); assert.equal(L.features.shape, 'bell'); for (const id of Object.keys(DOMAIN_LOOKS)) if (id !== BELFRY_ID) assert.ok(!DOMAIN_LOOKS[id].square, `${id} keeps its round plan`);
  for (const id of Object.keys(FAR_DOMAINS)) if (id !== BELFRY_ID) { const q = farDomainCentre(seed, id); assert.ok(q.rx !== c.rx || q.ry !== c.ry, `not on ${id}'s section`); }
  const s = fresh(), g = load(s, c.rx, c.ry), m = g.map; assert.equal(m.farDomain, BELFRY_ID); assert.equal(g.message, D.arrive); assert.equal(s.farQuests.belfry.status, 'found');
  // the square: every tile within the floor's half-width (Chebyshev) of the centre is floor, wobble aside
  let sq = 0, n = 0; for (const t of m.tiles) { const cd = Math.max(Math.abs(t.x - 16), Math.abs(t.y - 16)); if (cd <= L.floor - 1.2) { n++; if (t.kind === K.floor) sq++; } } assert.equal(sq, n, 'a square floor');
  assert.ok(m.tiles.some((t) => t.kind === K.floor && Math.hypot(t.x - 16, t.y - 16) > L.floor + .5), 'its corners reach past a round floor');
  const feats = m.tiles.filter((t) => t.kind === K.feature); assert.ok(feats.length >= 8 && feats.every((t) => t.blocked) && feats.some((t) => t.tower));
  assert.ok(m.tiles.filter((t) => t.kind === 'abyss').length > 20, 'the crypts round it');
  const seen = domainReach(m), ex = m.exits; for (const [x, y] of [[ex.north, 0], [ex.south, 31], [0, ex.west], [31, ex.east]]) assert.ok(seen[y * 32 + x], `gate ${x},${y}`);
  assert.ok(m.tiles.every((t) => t.blocked || t.kind === 'abyss' || seen[t.y * 32 + t.x]), 'nothing cut off');
  assert.ok(g.enemies.every((e) => e.worldBeast === BELFRY_ID)); assert.equal(worldBeastFor(s, m, c.rx, c.ry), null);
  assert.deepEqual(load(fresh(), c.rx, c.ry).map.tiles.map((t) => t.kind), m.tiles.map((t) => t.kind), 'the same each time');
  const ctx = new Proxy({}, { get: (_, k) => k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}, set: () => true });
  for (const t of m.tiles) assert.equal(drawLandscapeTile(ctx, t, t.x, t.y, 32, m.tiles, 32), true, t.kind);
});
test('its domain: the Belfry comes home (at once on the finding visit, after a wait later) and its fall far out opens the quest there', () => {
  const s = fresh(), c = farDomainCentre(seed, BELFRY_ID); let g = load(s, c.rx, c.ry);
  for (let i = 0; i < 90; i++) g.domainTick(1 / 30); const b = g.enemies.filter((e) => e.worldBeast === BELFRY_ID && !e.dead);
  assert.equal(b.length, 1, 'it comes'); assert.equal(b[0].kind, BELFRY_KIND); assert.equal(g.message, FAR_DOMAINS.belfry.comes); assert.deepEqual([s.worldBeasts.belfry.active.rx, s.worldBeasts.belfry.active.ry], [c.rx, c.ry]);
  g = load(s, c.rx, c.ry); assert.equal(g.enemies.filter((e) => e.worldBeast === BELFRY_ID).length, 1, 'still there on return');
  const t = fresh(); assert.equal(openFarQuest(t, BELFRY_ID, 200, 0), null); assert.equal(openFarQuest(t, BELFRY_ID, 1100, 9), BELFRY_ID); const q = t.farQuests.belfry; const h = load(t, q.rx, q.ry); assert.equal(h.map.farDomain, BELFRY_ID); assert.equal(t.farQuests.belfry.status, 'found');
});
test('the hunt board can call it: a major threat (rank 3), an echo of the beast', () => {
  assert.ok(HUNTS.major.includes(BELFRY_ID) && huntMajor(BELFRY_ID) && huntable(BELFRY_ID));
  const s: any = freshSave(); s.seed = 'BEL-HUNT'; assert.equal(huntGate(s, BELFRY_ID).major, true); assert.equal(huntGate(s, BELFRY_ID).need, HUNTS.rank.major);
});
