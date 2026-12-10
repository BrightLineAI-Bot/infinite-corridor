// The treasure annex necropolis gate (Tim, 2026-12-10: "a gate to a tomb... a necropolis"), a turning crossing's own wake line and
// Close View's gilt seams on a turning crossing's walls. The gate is presentation over the lamp-order annex's sealed gate: it blocks
// exactly where the bars did, opens (the sigil brightens, the slab goes down) once the lamps are lit in order, resumes exactly
// through a reload, and under reduced motion stands open at once with one glow.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, generatePinnedDungeon } from '../src/game.ts';
import { TREASURE_ANNEX, TURNING, NECRO_GATE, annexSite, treasureAnnexAct, turningField, turningLevel, turningGilt } from '../src/treasure-annex.ts';
import { ANNEX_NECRO, annexCoffinDraws, drawAnnexNecroGate, gateState, drawAnnexTile } from '../src/treasure-annex-render.ts';
import { CLOSE_VIEW_PROP_MODELS, ANNEX_NECRO_MODEL, modelSupported, modelTriangleCount } from '../src/close-view-models.ts';
import { CLOSE_VIEW_PROPS, closeViewPropPose } from '../src/close-view.ts';
import { CLOSE_VIEW_ACTOR_LOOK, closeViewMask } from '../src/close-view-gl.ts';

const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset: () => {} };
const save = (seed) => { const s: any = freshSave(); s.seed = seed; return s; };
const js = (v) => JSON.stringify(v);
const pinned = (seed, id, pin) => { const s = save(seed); s.consequences.dungeons[id] = { ...pin }; return generatePinnedDungeon(s, id) as any; };
function crossingOf(seed, ok, pin) {
  for (let k = 0; k < 400; k++) { const id = `dungeon:${seed}:g1:${3 + (k % 17)}:${-2 - Math.floor(k / 17)}:dungeon-gate`; if (ok(pinned(seed, id, pin)?.treasureAnnex)) return { seed, id }; }
  throw new Error(`none for ${seed}`);
}
function enter(seed, id, pin, s = save(seed)) {
  s.consequences.dungeons[id] = { ...pin };
  Object.assign(s.session, { area: 'overworld', rx: 3, ry: -2, x: 16, y: 16 }); Object.assign(s.position, { area: 'overworld', rx: 3, ry: -2, x: 16, y: 16 });
  const g: any = new Game(s, 0); g.installSystems(); s.session.activeDungeonId = id; s.session.dungeonReturn = { rx: 3, ry: -2, x: 16, y: 16 }; g.loadArea('dungeon', false);
  return { s, g, plan: g.map.treasureAnnex };
}
const ANNEX = { treasureAnnex: TREASURE_ANNEX.version };
const step = (g, t) => g.update(.016, idle, t);
function recorder() {
  const log: any[] = [], ctx: any = new Proxy({}, { get: (o, k) => (k in o ? o[k] : (...a) => { log.push(String(k)); }), set: (o, k, v) => { o[k] = v; if (k === 'globalAlpha' || k === 'fillStyle' || k === 'strokeStyle') log.push(`${String(k)}=${v}`); return true; } });
  return { ctx, log };
}
const colour = (p) => (Math.round(p.mesh[6] * 255) << 16) | (Math.round(p.mesh[7] * 255) << 8) | Math.round(p.mesh[8] * 255);
// wake a lamp-order annex and stand before its gate
function woken(seed = 'NECRO') {
  const { id } = crossingOf(seed, (p) => p?.type === 'lamps', ANNEX), E = enter(seed, id, ANNEX), { g, plan } = E;
  g.player.x = plan.threshold.x; g.player.y = plan.threshold.y; step(g, 1000); assert.equal(annexSite(E.s, id).stage, 'woken');
  return { ...E, id };
}
const lightAll = (g, plan) => { for (const q of plan.lamps.slice().sort((a, b) => a.order - b.order)) { const o = g.map.objects.find((p) => p.id === q.id); g.player.x = q.x; g.player.y = q.y; treasureAnnexAct(g, o, 'light', () => true); } };
const where = (live) => live.map((d) => `${d.object.where}:${d.object.kind}`);

test('Close View: the necropolis gate is a portal and a slab, each a supported prop inside the model budget', () => {
  for (const kind of ['annexNecroGate', 'annexNecroGateLit', 'annexNecroSlab', 'annexNecroSlabLit']) {
    assert.ok(modelSupported(kind), kind); const n = modelTriangleCount(kind); assert.ok(n > 30 && n <= 256, `${kind}: ${n} triangles`); assert.ok(CLOSE_VIEW_PROPS.objects[kind] === kind); }
  assert.strictEqual(CLOSE_VIEW_PROP_MODELS.annexNecroGateLit, CLOSE_VIEW_PROP_MODELS.annexNecroGate, 'the lit portal is the same model (only its light differs)');
  const M = ANNEX_NECRO_MODEL, gate = CLOSE_VIEW_PROP_MODELS.annexNecroGate as any[], slab = CLOSE_VIEW_PROP_MODELS.annexNecroSlab as any[], lit = CLOSE_VIEW_PROP_MODELS.annexNecroSlabLit as any[];
  const cols = (parts) => new Set(parts.map(colour));
  assert.ok(cols(gate).has(M.bone) && cols(gate).has(M.dark) && cols(gate).has(M.faint), 'bones, the niches\' dark and a small faint sigil');
  assert.ok(cols(slab).has(M.faint) && !cols(slab).has(M.light), 'sealed: the slab\'s sigil faint'); assert.ok(cols(lit).has(M.light), 'opening: bright');
  for (const parts of [gate, slab, lit]) assert.ok(parts.some((p) => p.lit === true && (colour(p) === M.faint || colour(p) === M.light)), 'the sigils lit from within (faint: a dim colour, lit)');
  assert.ok(!CLOSE_VIEW_ACTOR_LOOK.emissive.includes(M.faint), 'the creatures\' emissive list untouched');
  // it stands proud of the wall's face (x = face), on the floor, toward the way in (+x); the slab fills the opening
  let minZ = Infinity, maxX = -Infinity; for (const p of gate) for (let i = 0; i < p.mesh.length; i += 9) { minZ = Math.min(minZ, p.mesh[i + 2] + p.pz); maxX = Math.max(maxX, p.mesh[i] + p.px); } // (a part's mesh is about its pivot)
  assert.ok(minZ >= -1e-6 && maxX > M.face + .1, `on the floor (${minZ}), in front of the wall (${maxX})`);
  for (const p of slab) for (let i = 0; i < p.mesh.length; i += 9) assert.ok(Math.abs(p.mesh[i + 1]) <= M.open + 1e-6 && p.mesh[i] + p.px >= M.face - 1e-6, 'within the opening');
  // pose: facing the way in; the slab lowered by its record's lift (never raised)
  assert.deepEqual(closeViewPropPose('annexNecroSlab', { yaw: 1.2, lift: -.4 }, 999, false), { lift: -.4, yaw: 1.2, scale: 1 });
  assert.deepEqual(closeViewPropPose('annexNecroGate', { yaw: -2, lift: .5 }, 5, true), { lift: 0, yaw: -2, scale: 1 });
  assert.ok(CLOSE_VIEW_PROPS.glow.annexNecroGateLit[2] > CLOSE_VIEW_PROPS.glow.annexNecroGate[2], 'its light brightens as it opens');
});

test('sealed: a closed necropolis gate stands where the bars were, and blocks exactly as they did', () => {
  const { s, g, plan, id } = woken(), W = g.map.width, gt = g.map.tiles[plan.gate.i];
  assert.equal(gt.kind, 'annexGate'); assert.equal(gt.blocked, true, 'it blocks');
  assert.ok(plan.cells.some((c) => c.i === plan.gate.i && c.kind === 'annexGate' && c.blocked), 'the plan\'s own gate cell, unchanged');
  const live = annexCoffinDraws(recorder().ctx, g, 32, 2000); assert.deepEqual(where(live), ['door:annexCoffin', 'gate:annexNecroGate', 'slab:annexNecroSlab']);
  for (const d of live.slice(1)) { assert.equal(d.object.x, plan.gate.x); assert.equal(d.object.y, plan.gate.y); }
  assert.equal(live[2].object.lift, 0, 'the slab stands in the opening');
  // looking changes nothing; the sealed tile is drawn without bars (the gate stands over it)
  const tiles = js(g.map.tiles), saved = js(s); for (const d of live) d.fn(); assert.equal(js(g.map.tiles), tiles); assert.equal(js(s), saved);
  const r = recorder(); drawAnnexTile(r.ctx, gt, plan.gate.x, plan.gate.y, 32, g.map.tiles, W); assert.ok(r.log.filter((q) => q === 'fillRect').length <= 12, 'no bars');
  // the altar holds until the lamps are lit
  const altar = g.map.objects.find((o) => o.kind === 'annexAltar'); assert.equal(treasureAnnexAct(g, altar, 'open', () => true).message, TREASURE_ANNEX.messages.sealed);
  assert.equal(annexSite(s, id).openedAt, undefined);
});

test('on solving: the sigil brightens, then the slab goes down into the floor; after, an open portal, walked through', () => {
  const { s, g, plan, id } = woken(); g.lastUpdateNow = 5000; s.playSeconds = 40;
  lightAll(g, plan); const site = annexSite(s, id); assert.equal(site.stage, 'open'); assert.equal(site.openedAt, 40); assert.equal(g.annexGateOpen.t0, 5000);
  const t = g.map.tiles[plan.gate.i]; assert.equal(t.kind, 'annexArch'); assert.equal(t.blocked, false, 'the way is open as soon as the lamps are lit (as with the bars)');
  const ms = NECRO_GATE.ms, B = NECRO_GATE.brighten, at = (dt) => ({ ...gateState(g, t, 5000 + dt, false) });
  assert.deepEqual(at(0), { sealed: false, bright: 0, sink: 0, glow: 0 });
  const a = at(B * ms * .5); assert.ok(a.bright > .45 && a.bright < .55 && a.sink === 0, 'first the sigil brightens');
  const b = at(ms * (B + (1 - B) * .5)); assert.equal(b.bright, 1); assert.ok(b.sink > .45 && b.sink < .55, 'then the slab goes down');
  assert.deepEqual(at(ms), { sealed: false, bright: 0, sink: 1, glow: 0 }, 'done: open');
  assert.ok(ms >= 800 && ms <= 1200, 'about a second');
  let last = -1; for (let dt = 0; dt <= ms; dt += 25) { const q = at(dt); assert.ok(q.sink >= last, 'never rises again'); last = q.sink; }
  // the slab record: lit, lowered; gone once down
  let live = annexCoffinDraws(recorder().ctx, g, 32, 5000 + ms * .65); const slab = live.find((d) => d.object.where === 'slab').object;
  assert.equal(slab.kind, 'annexNecroSlabLit'); assert.ok(slab.lift < 0 && slab.lift > -ANNEX_NECRO.high, 'part way down');
  assert.equal(live.find((d) => d.object.where === 'gate').object.kind, 'annexNecroGateLit');
  live = annexCoffinDraws(recorder().ctx, g, 32, 5000 + ms + 1); assert.deepEqual(where(live), ['door:annexCoffin', 'gate:annexNecroGate'], 'an open necropolis portal, never a coffin');
  // Standard View: a fixed amount of drawing a frame, whatever the moment
  const n = (st) => { const r = recorder(); drawAnnexNecroGate(r.ctx, { x: 3, y: 4 }, 32, st); return r.log.length; };
  const sealed = n({ sealed: true, bright: 0, sink: 0, glow: 0 }), open = n({ sealed: false, bright: 0, sink: 1, glow: 0 });
  let most = 0; for (let dt = 0; dt <= ms; dt += 50) most = Math.max(most, n(gateState(g, t, 5000 + dt, false))); console.log(`canvas calls: sealed ${sealed}, opening at most ${most}, open ${open}`); assert.ok(most <= sealed * 2, 'bounded');
  assert.ok(open < sealed, 'open: no slab drawn');
});

test('a reload in the middle of opening finishes it; one after stands open, and the gate never closes again', () => {
  const E = woken(), { s, g, plan, id } = E; s.playSeconds = 100; g.lastUpdateNow = 1000; lightAll(g, plan);
  s.playSeconds = 100.4; g.sync();
  const mid = migrateSave(JSON.parse(js(s))); assert.equal(mid.version, 14); assert.equal(mid.treasureAnnexes.sites[id].openedAt, 100);
  const g2: any = new Game(mid, 70000); assert.ok(g2.map.treasureAnnex); assert.equal(g2.annexGateOpen.t0, 70000 - 400, 'it carries on from where it was');
  const t2 = g2.map.tiles[plan.gate.i]; assert.equal(t2.kind, 'annexArch'); assert.equal(t2.blocked, false);
  const q = gateState(g2, t2, 70000, false); assert.equal(q.bright, 1); assert.ok(q.sink > 0 && q.sink < 1);
  assert.equal(gateState(g2, t2, 70000 + NECRO_GATE.ms, false).sink, 1, 'and finishes');
  s.playSeconds = 130; g.sync(); const later = migrateSave(JSON.parse(js(s))), g3: any = new Game(later, 90000);
  assert.equal(g3.annexGateOpen, null, 'long open: nothing to play'); assert.deepEqual({ ...gateState(g3, g3.map.tiles[plan.gate.i], 90000, false) }, { sealed: false, bright: 0, sink: 1, glow: 0 });
  assert.equal(where(annexCoffinDraws(recorder().ctx, g3, 32, 90000)).join(), 'door:annexCoffin,gate:annexNecroGate');
  // a bad stamp is dropped; unknown fields kept
  const bad = migrateSave({ ...JSON.parse(js(s)), treasureAnnexes: { v: 1, sites: { [id]: { stage: 'open', lit: [], openedAt: 'x', keep: 2 } } } });
  assert.equal(bad.treasureAnnexes.sites[id].openedAt, undefined); assert.equal(bad.treasureAnnexes.sites[id].keep, 2);
});

test('reduced motion: the gate stands open at once and glows once, without moving', () => {
  const { s, g, plan } = woken(); g.lastUpdateNow = 3000; lightAll(g, plan); const t = g.map.tiles[plan.gate.i];
  const Q = NECRO_GATE.quietMs, at = (dt) => ({ ...gateState(g, t, 3000 + dt, true) });
  assert.deepEqual(at(0), { sealed: false, bright: 0, sink: 1, glow: 1 }, 'open at once, the one glow at its fullest');
  assert.ok(at(Q / 2).glow > .4 && at(Q / 2).glow < .6 && at(Q / 2).sink === 1); assert.deepEqual(at(Q), { sealed: false, bright: 0, sink: 1, glow: 0 });
  const live = annexCoffinDraws(recorder().ctx, g, 32, 3000 + Q / 2, true); assert.ok(!live.some((d) => d.object.where === 'slab'), 'no slab going down'); assert.equal(live.find((d) => d.object.where === 'gate').object.kind, 'annexNecroGateLit');
  const r = recorder(); drawAnnexNecroGate(r.ctx, { x: 1, y: 1 }, 32, gateState(g, t, 3000 + 100, true)); assert.ok(!r.log.includes('clip') && !r.log.includes('translate'), 'nothing slides');
});

test('a turning crossing wakes with its own line; an annex keeps its own', () => {
  assert.equal(TURNING.wake, 'The last of the old stone gives, and the shrine it was becoming stands open.');
  assert.notEqual(TURNING.wake, TREASURE_ANNEX.messages.wake);
  const { g, plan } = woken(); assert.equal(g.message === TREASURE_ANNEX.messages.wake || annexSite(g.save, plan.id).stage === 'woken', true);
  const { id } = crossingOf('NECROTURN', (p) => p?.turning, { turningAnnex: TURNING.version }), T = enter('NECROTURN', id, { turningAnnex: TURNING.version }), tp = T.plan;
  T.g.player.x = tp.threshold.x; T.g.player.y = tp.threshold.y; step(T.g, 1000); assert.notEqual(annexSite(T.s, id).stage, 'sealed'); assert.equal(T.g.message, TURNING.wake);
  const A = woken('NECROWAKE'); assert.equal(A.g.message, TREASURE_ANNEX.messages.wake);
});

test('Close View seams: only the walls beside ground turned to stage 2 or more, recounted only when the reach moves, carried in the tile mask', () => {
  const { id } = crossingOf('NECROSEAM', (p) => p?.turning, { turningAnnex: TURNING.version }), { s, g, plan } = enter('NECROSEAM', id, { turningAnnex: TURNING.version });
  const F = turningField(g.map), W = F.W, T = g.map.tiles, before = closeViewMask(g.map).data.slice();
  for (let i = 0; i < before.length; i += 4) assert.equal(before[i + 3] >> 1, 0, 'nothing gilded before she walks');
  const reach = Math.min(plan.depth - 4, Math.ceil(TURNING.stages[2] * plan.depth + TURNING.stagger) + TURNING.lag + 1);
  const G = turningGilt(g.map, F, reach), rev = F.giltRev; assert.ok(G && G.length === W * F.H);
  let walls = 0;
  for (let i = 0; i < G.length; i++) { if (!G[i]) continue; walls++; assert.ok(T[i].blocked && !T[i].annex, 'only walls'); assert.ok(G[i] === 1 || G[i] === 2);
    const x = i % W, y = (i - x) / W; let best = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = (y + dy) * W + x + dx; if (j >= 0 && j < G.length && F.dist[j] >= 0) best = Math.max(best, turningLevel(F.dist[j], j, reach, plan.depth, plan.salt)); }
    assert.equal(G[i], best - 1, 'the stage of the ground beside it'); assert.ok(best >= 2); }
  assert.ok(walls > 4, `some walls gilded (${walls})`);
  turningGilt(g.map, F, reach); assert.equal(F.giltRev, rev, 'the same reach: not recounted');
  turningGilt(g.map, F, reach - 1); assert.equal(F.giltRev, rev + 1); turningGilt(g.map, F, reach);
  // the mask: the wall bit kept, the stage and the style in the wall's spare bits; floors untouched
  const m = closeViewMask(g.map).data, style = TURNING.seams.styles.indexOf(plan.style);
  for (let i = 0; i < G.length; i++) { const a = m[i * 4 + 3]; if (G[i] && !m[i * 4 + 1]) { assert.equal(a & 1, 1); assert.equal((a >> 1) & 3, G[i]); assert.equal((a >> 3) & 3, style); } else assert.equal(a, before[i * 4 + 3], 'everything else as it was'); }
  // bounded: one byte a tile, made once with the field; nothing per frame
  assert.strictEqual(turningGilt(g.map, F, reach), G);
  // an ordinary crossing's mask is as it was (no field, no gilt)
  const { id: aid } = crossingOf('NECROSEAM', (p) => p?.type === 'lamps', ANNEX), A = enter('NECROSEAM', aid, ANNEX), am = closeViewMask(A.g.map).data;
  for (let i = 0; i < am.length; i += 4) assert.ok(am[i + 3] <= 1 || !A.g.map.tiles[i / 4].blocked);
});
