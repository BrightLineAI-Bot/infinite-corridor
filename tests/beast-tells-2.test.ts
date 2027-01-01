// Beast tells, stage 2 (2027-01-01): the five remaining world beasts' fixed leads at the floor and their warnings shaped as their blows;
// every ordinary monster's and pack boss's ground warning read as a tell (tells-minor.ts) and drawn by the one path (beast-tells-draw.ts),
// the legacy melee wind-ups and the shot lanes in the same palette and progress rule; the modules' boundaries; old saves. (The floor in
// every move, the tell-is-the-hit fights and the pool saves of all fourteen beasts: tests/beast-tells.test.ts.)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { arena, beast, run } from './pachy-harness.ts';
import { BEAST_TELLS, BEAST_TELL_KINDS, TELL_SEV, tellCovers, isTellPool, freshTell } from '../src/beast-tells.ts';
import { drawTell, drawWarnAt, shotLanePaint, shotLanePaints, SHOT_BANDS } from '../src/beast-tells-draw.ts';
import { teleTells, legacyTell, minorTell, MINOR_TELE_TYPES, MINOR_TELLS } from '../src/tells-minor.ts';
import { DANGER, FORCE_CUE, resetPackRuntime } from '../src/monster-pack.ts';
import { drawPackTelegraphs } from '../src/monster-render.ts';
import { SHOT_LANE_LOOK } from '../src/renderer.ts';
import { LYNX } from '../src/lumen-lynx.ts';
import { LEMUR } from '../src/lemurs.ts';
import { BRUISER, BRUISER_EMPOWERED } from '../src/bruisers.ts';
import { SKY_WHALE } from '../src/sky-whale.ts';
import { OCTO } from '../src/great-octopus.ts';
import { bruRadius } from '../src/bruiser-moves.ts';

const F = BEAST_TELLS.floor;
function recCtx() { const ops: any[] = []; return { ops, ctx: new Proxy({ globalAlpha: 1 } as any, { get: (o, k) => (k in o ? o[k] : typeof k === 'string' ? (...a) => { ops.push([k, ...a]); } : undefined), set: (o, k, v) => { o[k] = v; ops.push(['set', k, v]); return true; } }) }; }
const fills = (R) => R.ops.filter((o) => o[0] === 'set' && o[1] === 'fillStyle').map((o) => o[2]);
const strokes = (R) => R.ops.filter((o) => o[0] === 'set' && o[1] === 'strokeStyle').map((o) => o[2]);

// ------------------------------------------------------------------------------------------------ the modules
test('the modules: the contract imports nothing; the drawing path and the minor tells import only the contract; every new module is in the build and both workers', () => {
  const src = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), imports = (f) => [...src(f).matchAll(/^import .* from "(.*)";/gm)].map((m) => m[1]);
  assert.deepEqual(imports('beast-tells.ts'), []);
  assert.deepEqual(imports('beast-tells-draw.ts'), ['./beast-tells.ts']);
  assert.deepEqual(imports('tells-minor.ts'), ['./beast-tells.ts']);
  const build = readFileSync(new URL('../scripts/build.mjs', import.meta.url), 'utf8'), sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), pg = readFileSync(new URL('../proving-ground/sw.js', import.meta.url), 'utf8');
  for (const m of ['beast-tells-draw', 'tells-minor']) { assert.ok(build.includes(`'${m}'`), `build: ${m}`); assert.ok(sw.includes(`./src/${m}.js?v=`), `sw: ${m}`); assert.ok(pg.includes(`../src/${m}.js?v=`), `proving-ground sw: ${m}`); }
});

// ------------------------------------------------------------------------------------------------ the contract's stage-2 rows
test('the rows: five more beasts and the pack; every kind a known shape and severity; the minor blow is the game\'s DANGER pink', () => {
  for (const id of ['octopus', 'skyWhale', 'lumenLynx', 'lemur', 'bruiser', 'pack']) { const B = BEAST_TELL_KINDS[id]; assert.ok(B && B.cap > 0 && B.cap <= 32, id); for (const K of Object.values(B.kinds) as any) assert.ok(TELL_SEV.includes(K.sev), `${id}: ${K.sev}`); }
  const M = BEAST_TELLS.style.minor; assert.equal(M.fill, DANGER.fill); assert.equal(M.strong, DANGER.fillStrong); assert.equal(M.edge, DANGER.edge);
  assert.ok(BEAST_TELLS.minorLine < 1, 'a minor edge is thinner');
});

// ------------------------------------------------------------------------------------------------ the fixed leads raised to the floor
test('the floor in the data: every fixed lead of the five at least the floor (the raised ones at it)', () => {
  const leads = { afterRake: LYNX.after.warn, burrowRake: LYNX.burrow.rake, burrowWarn: LYNX.burrow.warn, starfall: LYNX.burrow.fall, volleyFlash: LEMUR.tailVolley.flash, volleyGap: LEMUR.tailVolley.gap,
    rocketAim: BRUISER_EMPOWERED.rocket.aim, rocketCut: BRUISER_EMPOWERED.slash.telegraph, coreThrow: BRUISER_EMPOWERED.ball.aim, lodestoneHold: BRUISER.lodestone.hold, nade: BRUISER.grenade.flight + BRUISER.grenade.fuse,
    retell: SKY_WHALE.guns.retell, bombFall: SKY_WHALE.bombRun.fall, hatch: OCTO.hatch.fall };
  for (const [k, v] of Object.entries(leads)) assert.ok(v >= F - 1e-9, `${k}: ${v}`);
  for (const v of [LYNX.after.warn, LYNX.burrow.rake, LEMUR.tailVolley.flash, LEMUR.tailVolley.gap, BRUISER_EMPOWERED.rocket.aim, BRUISER_EMPOWERED.slash.telegraph, BRUISER_EMPOWERED.ball.aim]) assert.equal(v, F);
});

// ------------------------------------------------------------------------------------------------ the minor tells: a pack telegraph read as tells
test('tells-minor: every ground type of a pack telegraph becomes its shape; an axis aim keeps its heading; the lead is the wind-up; a hint (capsule, r0, sev) is honoured; other types lay nothing', () => {
  const T = (tele, warn = .3, total = .6, sev = 'minor') => { const n = teleTells(tele, 5, 5, warn, total, sev); return { n, q: minorTell(0) }; };
  let r = T({ type: 'arc', aim: { x: 0, y: 1 }, radius: 2, arc: 90 }); assert.equal(r.q.shape, 'sector'); assert.ok(Math.abs(r.q.a - Math.PI / 2) < 1e-9, 'straight down stays straight down'); assert.ok(Math.abs(r.q.span - Math.PI / 4) < 1e-9);
  assert.ok(tellCovers(r.q, 5, 6.9) && !tellCovers(r.q, 6.9, 5), 'a quarter fan below it');
  r = T({ type: 'lane', aim: { x: -1, y: 0 }, length: 4, width: .5 }); assert.equal(r.q.shape, 'lane'); assert.ok(tellCovers(r.q, 1.2, 5) && !tellCovers(r.q, 6, 5));
  r = T({ type: 'lane', aim: { x: 1, y: 0 }, length: 4, width: .5, capsule: true }); assert.equal(r.q.shape, 'capsule'); assert.ok(tellCovers(r.q, 9.4, 5) && !tellCovers(r.q, 9.4, 5.6));
  r = T({ type: 'rect', aim: { x: 0, y: -1 }, length: 3, width: .4 }); assert.equal(r.q.shape, 'lane'); assert.ok(tellCovers(r.q, 5, 2.1));
  r = T({ type: 'circle', x: 8, y: 8, radius: 1.5 }); assert.equal(r.q.shape, 'circle'); assert.equal(r.q.x, 8); assert.ok(tellCovers(r.q, 9.4, 8) && !tellCovers(r.q, 9.6, 8));
  r = T({ type: 'circle', x: 8, y: 8, radius: 5, r0: 1 }); assert.equal(r.q.shape, 'ring', 'an annulus: the Array Pulse');
  r = T({ type: 'cone', aim: { x: 1, y: 0 }, length: 3, arc: 60 }); assert.equal(r.q.shape, 'sector'); assert.equal(r.q.r, 3);
  r = T({ type: 'ring', radius: 3 }); assert.equal(r.q.sev, 'zone', 'a reach: a dashed zone');
  r = T({ type: 'ring', radius: 3, inhale: true }); assert.equal(r.q.sev, 'force', 'an inhale: a pull');
  r = T({ type: 'arc', aim: { x: 1, y: 0 }, radius: 2, arc: 40, sev: 'force' }); assert.equal(r.q.sev, 'force', 'a move\'s own severity (the Lodestone\'s pull)');
  r = T({ type: 'tendrils', dirs: [{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }], length: 3, width: .3 }); assert.equal(r.n, 3);
  r = T({ type: 'circle', x: 1, y: 1, radius: 1 }, .3, .6, 'heavy'); assert.equal(r.q.sev, 'heavy'); assert.ok(Math.abs(r.q.total - .6) < 1e-9 && Math.abs(r.q.warn - .3) < 1e-9, 'its lead: the wind-up');
  r = T({ type: 'circle', x: 1, y: 1, radius: 1, left: .2, total: .8 }); assert.equal(r.q.total, .8); assert.equal(r.q.warn, .2, 'a move\'s own lead');
  for (const type of ['beam', 'laser', 'blink', 'tether', 'brace', 'spit', 'shadow', 'wedge']) assert.equal(teleTells({ type, aim: { x: 1, y: 0 } }, 0, 0, 0, 1), 0, type);
  assert.ok(MINOR_TELE_TYPES.length === 7 && MINOR_TELLS.cap >= 3);
});
test('tells-minor: a legacy melee wind-up is its real shape with the Wayfarer\'s allowance, at its ground point', () => {
  assert.equal(legacyTell({ kind: 'slam', x: 5.5, y: 5.6, range: 1.2 }, .38, .2, .6), 1); let q = minorTell(0); assert.equal(q.shape, 'circle'); assert.ok(Math.abs(q.r - 1.58) < 1e-9); assert.ok(Math.abs(q.x - 5) < 1e-9 && Math.abs(q.y - 5) < 1e-9);
  legacyTell({ kind: 'stab', x: 5.5, y: 5.6, range: 2, width: .2, dx: 0, dy: 1 }, .38, .2, .6); q = minorTell(0); assert.equal(q.shape, 'lane'); assert.ok(Math.abs(q.len - 2.38) < 1e-9 && Math.abs(q.half - .58) < 1e-9 && Math.abs(q.a - Math.PI / 2) < 1e-9);
  legacyTell({ kind: 'sweep', x: 5.5, y: 5.6, range: 1.5, arc: 120, dx: 1, dy: 0 }, .38, .2, .6); q = minorTell(0); assert.equal(q.shape, 'sector'); assert.ok(Math.abs(q.span - Math.PI / 3) < 1e-9);
});

// ------------------------------------------------------------------------------------------------ one look for every pack telegraph
test('drawPackTelegraphs: an ordinary monster\'s arc is drawn by the one path (the minor pink, a true circle\'s arc, no squashed ellipse), strong near the blow; reduced motion holds still', () => {
  const foe = (t, tele, boss = false) => ({ id: 'f', kind: 'sunderjaw', x: 5, y: 5, packKind: true, boss, pack: { attack: 'bite', phase: 'windup', t, tellTotal: 1, tele } });
  const early = recCtx(); drawPackTelegraphs(early.ctx, [foe(.9, { type: 'arc', aim: { x: 1, y: 0 }, radius: 1.5, arc: 90 })], 32, 500);
  assert.ok(fills(early).includes(DANGER.fill)); assert.ok(!early.ops.some((o) => o[0] === 'ellipse'), 'no squashed ellipse'); assert.ok(early.ops.some((o) => o[0] === 'arc'));
  const late = recCtx(); drawPackTelegraphs(late.ctx, [foe(.05, { type: 'arc', aim: { x: 1, y: 0 }, radius: 1.5, arc: 90 })], 32, 500); assert.ok(fills(late).includes(DANGER.fillStrong), 'strong near the blow');
  assert.ok(strokes(late).includes(BEAST_TELLS.style.minor.hot), 'its edge hot at the end');
  const a = recCtx(), b = recCtx(); drawPackTelegraphs(a.ctx, [foe(.5, { type: 'ring', radius: 3, inhale: true })], 32, 500, () => true, { reduceMotion: true }); drawPackTelegraphs(b.ctx, [foe(.5, { type: 'ring', radius: 3, inhale: true })], 32, 9000, () => true, { reduceMotion: true });
  assert.deepEqual(a.ops, b.ops, 'reduced motion: a pull\'s waves stand still'); assert.ok(strokes(a).includes(FORCE_CUE.edge));
});
test('drawWarnAt: an arming spot\'s circle in the one look (a true circle, pink, filling toward impact)', () => {
  const R = recCtx(); drawWarnAt(R.ctx, 100, 100, 32, .5, 32); assert.ok(fills(R).includes(BEAST_TELLS.style.blow.fill)); assert.ok(!R.ops.some((o) => o[0] === 'ellipse')); assert.ok(R.ops.filter((o) => o[0] === 'arc').length >= 2, 'its edge and its growing fill');
  const src = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
  for (const f of ['crimson-dragon-render.ts', 'doom-chaser-render.ts', 'briar-stag-render.ts']) assert.match(src(f), /const warn = \(ctx, x, y, r, progress\) => drawWarnAt\(/, f);
});

// ------------------------------------------------------------------------------------------------ the shot lanes
test('the shot lanes: the minor pink by band, fading to the tip; strong and hot past strongAt (the one progress rule)', () => {
  const P = shotLanePaints(), alpha = (c) => Number(/,([\d.]+)\)$/.exec(c)[1]);
  assert.equal(SHOT_BANDS, BEAST_TELLS.shotBands.length); assert.equal(P.calm[0].fill, DANGER.fill); assert.equal(P.calm[0].edge, DANGER.edge); assert.equal(P.strong[0].fill, DANGER.fillStrong);
  for (let k = 1; k < SHOT_BANDS; k++) assert.ok(alpha(P.calm[k].fill) < alpha(P.calm[k - 1].fill) && alpha(P.strong[k].edge) < alpha(P.strong[k - 1].edge));
  assert.equal(shotLanePaint(0, .2), P.calm[0]); assert.equal(shotLanePaint(0, BEAST_TELLS.strongAt + .01), P.strong[0]);
  assert.deepEqual(SHOT_LANE_LOOK.bands.map((b) => b.fill), P.calm.map((b) => b.fill), 'the renderer\'s lanes are the contract\'s');
});

// ------------------------------------------------------------------------------------------------ the geometry fixes, by hand
function world(player) { const w: any = arena({ size: 32, player }); w.width = 32; w.height = 32; return w; }
function start(kind, id, player = { x: 16, y: 17 }, o: any = {}) { const w = world(player), e: any = beast(w, kind, { id: 'B', x: 16, y: 13, hp: 1e6, damage: 100, ...o }); e.packAttacks = [id]; let tele = null;
  run(w, 4, () => { if (!tele && e.pack?.attack === id && e.pack.tele) tele = { ...e.pack.tele }; }); return { w, e, tele }; }
test('the geometry fixes: a body\'s rush and a piston\'s reach are capsules as wide as their hit; a jet, an arm or a beam from the Aeromantle a capsule; its Array Pulse an annulus', () => {
  const lunge = start('bruiserScreen', 'bruLunge'); assert.ok(lunge.tele?.capsule, 'the lunge: a capsule'); assert.ok(Math.abs(lunge.tele.width - (bruRadius(lunge.e) + BRUISER.lunge.hitR)) < 1e-9, 'as wide as its body + hitR');
  const pierce = start('bruiserCone', 'bruPierce'); assert.ok(pierce.tele?.capsule); assert.ok(pierce.tele.length > BRUISER.pierce.dist - 1 && pierce.tele.length <= bruRadius(pierce.e) + BRUISER.pierce.dist + 1e-9, 'its reach: body + len');
  const jet = start('greatOctopus', 'octoJet', { x: 16, y: 19 }); assert.ok(jet.tele?.capsule, 'the Siphon Lance: a capsule');
  const pulse = start('greatOctopus', 'octoPulse', { x: 16, y: 15 }); if (pulse.tele) { assert.ok(pulse.tele.r0 > 0 && pulse.tele.radius > OCTO.pulse.to, 'the Array Pulse: from `from` to `to` and its band'); }
  const lode = start('bruiserCone', 'bruLodestone', { x: 16, y: 16 }); if (lode.tele?.type === 'arc') assert.equal(lode.tele.sev, 'force', 'the Lodestone\'s cone pulls: no pink');
});
test('the geometry fixes: Lumenlynx\'s rake is marked where its lunge takes it; Thunderbelly\'s strafe as wide as its rounds land', () => {
  const w = world({ x: 16, y: 15 }), e: any = beast(w, 'lumenLynx', { id: 'L', x: 16, y: 13, hp: 1e6, damage: 100 }); e.packAttacks = ['lnxRake']; let q = null, at = null;
  run(w, 3, () => { const r = e.lnxRun; if (!q && r?.move === 'lnxRake' && r.phase === 'windup') { q = { ...e.lnxFx.marks.find((m) => m.on && m.kind === 'arc') }; at = { x: e.x, y: e.y }; } });
  assert.ok(q && at, 'it raked'); assert.ok(Math.abs(Math.hypot(q.x - at.x, q.y - at.y) - LYNX.rake.lunge) < 1e-6, 'the arc stands a lunge ahead');
  const G = SKY_WHALE.guns, ww = world({ x: 16, y: 20 }), wh: any = beast(ww, 'skyWhale', { id: 'W', x: 16, y: 10, hp: 1e6, damage: 100 }); wh.packAttacks = ['whaleGuns']; let lane = null;
  run(ww, 10, () => { (wh.whaleRun || {}).fight = 99; if (!lane) { const m = wh.whaleFx?.marks.find((t) => t.on && t.kind === 'lane' && t.src === 'whaleGuns'); if (m) lane = { ...m }; } });
  assert.ok(lane, 'it strafed'); assert.equal(lane.shape, 'capsule'); assert.ok(Math.abs(lane.half - (G.spread * .5 + G.r)) < 1e-9, 'half: both guns\' spread and a round\'s radius');
});

// ------------------------------------------------------------------------------------------------ saves
test('saves: effects records from before stage 2 (no tell pool, or a pool of the old marks) resume with a fresh empty tell pool; unknown fields kept', () => {
  const cases = [['greatOctopus', 'octoFx', 'marks', 'octopus', 'octoSweep'], ['bruiserSkull', 'bruFx', 'marks', 'bruiser', 'bruHew'], ['lemur', 'lemurFx', 'tells', 'lemur', 'lemurSlap'], ['lumenLynx', 'lnxFx', 'marks', 'lumenLynx', 'lnxRake'], ['skyWhale', 'whaleFx', 'marks', 'skyWhale', 'whaleSalvo']];
  for (const [kind, fx, key, row, id] of cases) { const w = world({ x: 16, y: 16 }), e: any = beast(w, kind, { id: 'S', x: 16, y: 13, hp: 1e6, damage: 100 }); e.packAttacks = [id]; run(w, 1);
    const saved = JSON.parse(JSON.stringify(e)); assert.ok(saved[fx], kind); if (row === 'lumenLynx' || row === 'skyWhale') saved[fx][key] = saved[fx][key].map(() => ({ on: true, kind: 'ring', x: 1, y: 1, r: 1, r2: 0, warn: .3, total: 1, t: 0 })); else delete saved[fx][key]; /* the old marks, or none */ saved[fx].keepMe = 3; saved.unknownField = 'kept'; resetPackRuntime(saved);
    const w2 = world({ x: 16, y: 16 }); w2.enemies.push(saved); run(w2, 2);
    assert.ok(isTellPool(saved[fx][key], BEAST_TELL_KINDS[row].cap), `${kind}: its tell pool made`); assert.equal(saved[fx].keepMe, 3, `${kind}: its effects record kept`); assert.equal(saved.unknownField, 'kept'); }
});
