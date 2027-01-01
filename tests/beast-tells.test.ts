// Beast tells (beast-tells.ts, 2026-12-31, stage 1): the one warning system for world-beast attacks. The contract's data and pool; the
// covering geometry; the one drawing path (both views read it: Close View captures the ground pass); the wind-up floor in every move of
// the eight stage-1 beasts (the Unfolder, the Wandering Belfry, the Gnomon, the Lodestar Keel, the Errata, the Stormwheel, the Sidelong,
// the Joka); every tell drawn exactly where its blow lands (headless fights: just inside the tell the blow lands, just outside it
// misses); old saved pools resume; nothing random.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, beast, run } from './pachy-harness.ts';
import { BEAST_TELLS, BEAST_TELL_KINDS, TELL_SHAPES, TELL_SEV, freshTell, tellPool, isTellPool, ensureTells, layTell, tickTells, clearTells, tellProgress, beastWindup, tellCovers } from '../src/beast-tells.ts';
import { drawBeastTells } from '../src/beast-tells-draw.ts'; // (stage 2: the drawing path is its own module)
import { tuneDungeonThreat } from '../src/enemy-patterns.ts';
import { DANGER, FORCE_CUE, resetPackRuntime } from '../src/monster-pack.ts';
import { UNFOLDER, UNFOLDER_ATTACKS, UNFOLDER_CAPS, UNFOLDER_MOVES, UNFOLDER_KIND } from '../src/unfolder.ts';
import { BELFRY, BELFRY_CAPS, BELFRY_MOVES, BELFRY_KIND } from '../src/belfry.ts';
import { GNOMON, GNOMON_CAPS, GNOMON_MOVES, GNOMON_KIND, HOUR_STRIKES, UMBRA } from '../src/gnomon.ts';
import { KEEL, KEEL_CAPS, KEEL_MOVES, KEEL_KIND } from '../src/lodestar-keel.ts';
import { ERRATA, ERRATA_CAPS, ERRATA_MOVES, ERRATA_KIND } from '../src/errata.ts';
import { STORMWHEEL, STORMWHEEL_CAPS, STORMWHEEL_MOVES, STORMWHEEL_KIND } from '../src/stormwheel.ts';
import { SIDELONG, SIDELONG_CAPS, SIDELONG_MOVES, SIDELONG_KIND } from '../src/sidelong.ts';
import { KAIJU, KAIJU_MOVES, KAIJU_KIND } from '../src/kaiju.ts';
import { drawUnfolderGround } from '../src/unfolder-render.ts';
import { drawBelfryGround } from '../src/belfry-render.ts';
import { drawGnomonGround } from '../src/gnomon-render.ts';
import { drawKeelGround } from '../src/lodestar-keel-render.ts';
import { drawErrataGround } from '../src/errata-render.ts';
import { drawStormwheelGround } from '../src/stormwheel-render.ts';
import { drawSidelongGround } from '../src/sidelong-render.ts';
import { drawKaijuGround } from '../src/kaiju-render.ts';
import { REND, REND_MOVES, REND_KIND } from '../src/rendhorn.ts'; // the Rendhorn (2026-12-31)
import { drawRendhornGround } from '../src/rendhorn-render.ts';
// stage 2 (2027-01-01): Thunderbelly, Lumenlynx (their own run records), the Aeromantle, the lemurs and the Foundry Bailiffs (the pack's
// run record, e.pack: their moves' own warnings are their pack telegraph, read as tells by tells-minor.ts)
import { SKY_WHALE_KIND, SKY_WHALE_MOVES, SKY_WHALE_CAPS } from '../src/sky-whale.ts';
import { LYNX_KIND, LYNX_CHOSEN, LYNX_CAPS } from '../src/lumen-lynx.ts';
import { OCTO_KIND, OCTO_MOVES } from '../src/great-octopus.ts';
import { OCTO_CAPS } from '../src/octopus-moves.ts';
import { LEMUR_KIND, LEMUR_MOVES } from '../src/lemurs.ts';
import { LEMUR_CAPS } from '../src/lemur-moves.ts';
import { BRUISER_KINDS, BRUISER_MOVES } from '../src/bruisers.ts';
import { BRU_CAPS } from '../src/bruiser-moves.ts';
import { drawSkyWhaleGround } from '../src/sky-whale-render.ts';
import { drawLynxGround } from '../src/lumen-lynx-render.ts';
import { drawOctopusGround } from '../src/octopus-render.ts';
import { drawLemurGround } from '../src/lemur-render.ts';
import { drawBruiserGround } from '../src/bruiser-render.ts';
import { drawPackTelegraphs } from '../src/monster-render.ts';
import { teleTells, minorTell } from '../src/tells-minor.ts';

const F = BEAST_TELLS.floor;
// the eight: their kind, moves, run record, effects record, pool table row, caps and ground drawing
const BEASTS = [
  { id: 'unfolder', kind: UNFOLDER_KIND, moves: UNFOLDER_MOVES, run: 'unfRun', fx: 'unfFx', caps: UNFOLDER_CAPS, ground: drawUnfolderGround },
  { id: 'belfry', kind: BELFRY_KIND, moves: BELFRY_MOVES, run: 'belRun', fx: 'belFx', caps: BELFRY_CAPS, ground: drawBelfryGround },
  { id: 'gnomon', kind: GNOMON_KIND, moves: GNOMON_MOVES, run: 'gnoRun', fx: 'gnoFx', caps: GNOMON_CAPS, ground: drawGnomonGround },
  { id: 'lodestarKeel', kind: KEEL_KIND, moves: KEEL_MOVES, run: 'keelRun', fx: 'keelFx', caps: KEEL_CAPS, ground: drawKeelGround },
  { id: 'errata', kind: ERRATA_KIND, moves: ERRATA_MOVES, run: 'errRun', fx: 'errFx', caps: ERRATA_CAPS, ground: drawErrataGround },
  { id: 'stormwheel', kind: STORMWHEEL_KIND, moves: STORMWHEEL_MOVES, run: 'swRun', fx: 'swFx', caps: STORMWHEEL_CAPS, ground: drawStormwheelGround },
  { id: 'sidelong', kind: SIDELONG_KIND, moves: SIDELONG_MOVES, run: 'sdlRun', fx: 'sdlFx', caps: SIDELONG_CAPS, ground: drawSidelongGround },
  { id: 'kaiju', kind: KAIJU_KIND, moves: KAIJU_MOVES, run: 'kjRun', fx: 'kjFx', caps: KAIJU.caps, ground: drawKaijuGround },
  { id: 'rendhorn', kind: REND_KIND, moves: REND_MOVES, run: 'rhRun', fx: 'rhFx', caps: REND.caps, ground: drawRendhornGround }, // the Rendhorn (2026-12-31)
  // stage 2 (2027-01-01); `pack`: the move runs on e.pack (view() reads it as a run record) and its own warning is its pack telegraph;
  // `key`: its tell pool's name on its effects record
  { id: 'skyWhale', kind: SKY_WHALE_KIND, moves: SKY_WHALE_MOVES, run: 'whaleRun', fx: 'whaleFx', caps: SKY_WHALE_CAPS, ground: drawSkyWhaleGround },
  { id: 'lumenLynx', kind: LYNX_KIND, moves: LYNX_CHOSEN, run: 'lnxRun', fx: 'lnxFx', caps: LYNX_CAPS, ground: drawLynxGround },
  { id: 'octopus', kind: OCTO_KIND, moves: OCTO_MOVES, pack: true, fx: 'octoFx', caps: OCTO_CAPS, ground: packGround(drawOctopusGround) },
  { id: 'lemur', kind: LEMUR_KIND, moves: LEMUR_MOVES, pack: true, fx: 'lemurFx', key: 'tells', caps: { marks: LEMUR_CAPS.tells }, ground: packGround(drawLemurGround) },
  ...BRUISER_KINDS.map((kind) => ({ id: 'bruiser', kind, moves: BRUISER_MOVES[kind], pack: true, fx: 'bruFx', caps: BRU_CAPS, ground: packGround(drawBruiserGround) })),
];
// A pack beast's ground: its own (its pool's tells) and its pack telegraph (monster-render.ts drawPackTelegraphs: the same one path).
function packGround(own) { return (ctx, e, s, now, o) => { own(ctx, e, s, now, o); drawPackTelegraphs(ctx, [e], s, now, () => true, { reduceMotion: !!o?.quiet }); }; }
// Its move's run record (its own, or the pack's read the same way) and its tells (its pool's, and its pack telegraph's).
const NONE = Object.freeze({ move: null, phase: null, total: 0, mt: 0, seq: -1 });
function view(B, e) { if (!B.pack) return e[B.run]; const s = e.pack; return s ? { move: s.attack, phase: s.phase, total: s.tellTotal, mt: s.t, seq: s.seq } : NONE; }
function tellsOf(B, e) { const pool = (e[B.fx]?.[B.key || 'marks'] || []).filter((q) => q.on); if (!B.pack || !e.pack?.tele) return pool;
  const n = teleTells(e.pack.tele, e.x, e.y, e.pack.phase === 'windup' ? e.pack.t : 0, e.pack.tellTotal || 0, 'blow'); for (let i = 0; i < n; i++) pool.push({ ...minorTell(i), pack: true }); return pool; }
const noRandom = (fn) => { const r = Math.random; Math.random = () => { throw new Error('Math.random in a beast tell'); }; try { return fn(); } finally { Math.random = r; } };
function world(player = { x: 16, y: 19 }) { const w: any = arena({ size: 32, player }); w.width = 32; w.height = 32; return w; }
function oneMove(B, id, o: any = {}) { const w = world(o.player), e: any = beast(w, B.kind, { id: 'B', x: 16, y: 13, hp: o.hp ?? 1e6, damage: 100 }); e.packAttacks = [id]; if (o.half) e.hp = 4.9e5; if (B.id === 'gnomon') e.gnoSunA = -Math.PI / 2; return { w, e }; }
// a canvas that allows only what the beasts' own tests allow (no rect, no clip), recording each call and its arguments
function recCtx(strict = true) { const ops: any[] = []; const ok = strict ? /^(save|restore|beginPath|moveTo|lineTo|arc|ellipse|fill|stroke|closePath|fillRect|strokeRect|translate|rotate|scale|setLineDash)$/ : /^[a-zA-Z]+$/;
  return { ops, ctx: new Proxy({ globalAlpha: 1, measureText: () => ({ width: 10 }), createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }) } as any, { get: (o, k) => (k in o ? o[k] : typeof k === 'string' && ok.test(k) ? (...a) => { ops.push([k, ...a.map((v) => typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)]); } : undefined),
    set: (o, k, v) => { o[k] = v; ops.push(['set', k, v]); return true; } }) }; }

// ------------------------------------------------------------------------------------------------ the contract's data
test('the contract: one frozen table; the floor is the ordinary monsters\' (tuneDungeonThreat); the damage pink is the game\'s DANGER, a pull the FORCE_CUE; every kind a known shape and severity', () => {
  assert.ok(Object.isFrozen(BEAST_TELLS) && Object.isFrozen(BEAST_TELLS.style) && Object.isFrozen(BEAST_TELL_KINDS));
  const dummy: any = { damage: 10, maxHp: 10 }; tuneDungeonThreat(dummy); assert.equal(dummy.minimumAttackWindup, F, 'the floor: an ordinary dungeon threat\'s minimum wind-up');
  assert.equal(F, .62);
  for (const sev of ['blow', 'heavy']) { assert.equal(BEAST_TELLS.style.blow.fill, DANGER.fill); assert.equal(BEAST_TELLS.style.blow.strong, DANGER.fillStrong); assert.equal(BEAST_TELLS.style.blow.edge, DANGER.edge); assert.ok(BEAST_TELLS.style[sev].fill.startsWith('rgba(255,80,190,')); }
  assert.equal(BEAST_TELLS.style.force.edge, FORCE_CUE.edge, 'a pull or push: the game\'s pale force cue');
  for (const sev of TELL_SEV) assert.ok(BEAST_TELLS.style[sev], sev);
  for (const B of BEASTS) { const row = BEAST_TELL_KINDS[B.id]; assert.ok(row, B.id); assert.ok(row.cap > 0 && row.cap <= 32 && row.life > 0 && row.life <= 12, `${B.id}: bounded`);
    assert.equal(B.caps.marks, row.cap, `${B.id}: its caps read the tell table`);
    for (const [k, K] of Object.entries(row.kinds) as any) { assert.ok(TELL_SHAPES.includes(K.shape), `${B.id} ${k} shape`); assert.ok(TELL_SEV.includes(K.sev), `${B.id} ${k} severity`); } }
  assert.equal(Object.keys(BEAST_TELL_KINDS).length, 15, 'stage 1: the eight newest beasts, and the Rendhorn (2026-12-31); stage 2: five more and the pack\'s (ordinary monsters)');
});

test('the pool: made once, a stale or resized pool made again empty; lay, age, clear (with kept kinds); a full pool drops a tell, or reuses its oldest for the Joka; an unknown kind throws', () => {
  const P = tellPool(4); assert.ok(isTellPool(P, 4) && !isTellPool(P, 5) && !isTellPool([{ on: false }], 1)); assert.deepEqual(Object.keys(freshTell()).sort(), Object.keys(P[0]).sort());
  const Fx: any = { marks: [{ on: true, kind: 'cross', x: 1, y: 1, warn: .5, total: 1, t: 0 }] }; const made = ensureTells(Fx, 'unfolder'); assert.equal(made.length, BEAST_TELL_KINDS.unfolder.cap); assert.ok(made.every((q) => !q.on), 'an old pool is made again, empty');
  assert.equal(ensureTells(Fx, 'unfolder'), made, 'a current pool is kept');
  const i = layTell(made, 'unfolder', 'square', 3, 4, { from: -1, len: 1, half: 1, warn: .8 }); const q = made[i];
  assert.equal(q.shape, 'lane'); assert.equal(q.sev, 'blow'); assert.equal(q.total, .8); assert.equal(tellProgress(q), 0);
  tickTells(made, 'unfolder', .4); assert.ok(Math.abs(tellProgress(q) - .5) < 1e-9); tickTells(made, 'unfolder', 1); assert.equal(q.warn, 0); assert.equal(tellProgress(q), 1); assert.ok(q.on, 'holds at impact');
  tickTells(made, 'unfolder', BEAST_TELL_KINDS.unfolder.life); assert.equal(q.on, false, 'a stray tell is dropped after its life');
  const a = layTell(made, 'unfolder', 'line', 0, 0, { len: 2, half: .3, warn: 1 }), b = layTell(made, 'unfolder', 'grid', 0, 0, { warn: 1 }); clearTells(made, ['line']); assert.ok(made[a].on && !made[b].on);
  const small = tellPool(2); assert.ok(layTell(small, 'belfry', 'toll', 0, 0, { warn: 1 }) >= 0 && layTell(small, 'belfry', 'toll', 0, 0, { warn: 1 }) >= 0); assert.equal(layTell(small, 'belfry', 'toll', 0, 0, { warn: 1 }), -1, 'full: not laid');
  const kj = tellPool(2); layTell(kj, 'kaiju', 'ring', 0, 0, { warn: 1 }); tickTells(kj, 'kaiju', .5); layTell(kj, 'kaiju', 'ring', 1, 0, { warn: 1 }); assert.equal(layTell(kj, 'kaiju', 'zap', 2, 0, { warn: 1 }), 0, 'the Joka reuses its oldest');
  assert.throws(() => layTell(made, 'unfolder', 'nonsense', 0, 0, {}));
  assert.equal(beastWindup(.3), F); assert.equal(beastWindup(1.4), 1.4, 'never shortens');
});

test('the shapes: each covers exactly its geometry (circle, ring, band, lane, capsule with its clip, sector with an inner edge, cells)', () => {
  const T = (o) => Object.assign(freshTell(), { on: true }, o);
  const c = T({ shape: 'circle', x: 0, y: 0, r: 2 }); assert.ok(tellCovers(c, 1.99, 0) && !tellCovers(c, 2.01, 0) && tellCovers(c, 2.2, 0, .25));
  const r = T({ shape: 'ring', r: 3, r0: 2 }); assert.ok(tellCovers(r, 2.5, 0) && !tellCovers(r, 1.9, 0) && !tellCovers(r, 3.1, 0));
  const b = T({ shape: 'band', r: 4, half: .5 }); assert.ok(tellCovers(b, 0, 4.4) && !tellCovers(b, 0, 3.4) && !tellCovers(b, 0, 4.6));
  const l = T({ shape: 'lane', a: Math.PI / 2, from: -.5, len: 6, half: .5 }); assert.ok(tellCovers(l, 0, 5.9) && tellCovers(l, .45, -.45) && !tellCovers(l, .6, 3) && !tellCovers(l, 0, 6.2) && !tellCovers(l, 0, -.6));
  const k = T({ shape: 'capsule', a: 0, from: 1, len: 5, half: .5 }); assert.ok(tellCovers(k, 5.4, 0) && !tellCovers(k, 5.6, 0) && tellCovers(k, .6, 0) && !tellCovers(k, 1, .6));
  const kc = T({ shape: 'capsule', a: 0, from: 0, len: 5, half: 1, clip: 5 }); assert.ok(tellCovers(kc, 4.9, 0) && !tellCovers(kc, 5.3, 0), 'clipped at its circle');
  const s = T({ shape: 'sector', a: 0, span: .5, r: 4, r0: 1 }); assert.ok(tellCovers(s, 2, 0) && tellCovers(s, 3, Math.tan(.45) * 3) && !tellCovers(s, 3, Math.tan(.55) * 3) && !tellCovers(s, .9, 0) && !tellCovers(s, 4.1, 0));
  const cs = T({ shape: 'cells', a: 0, r: 2, cells: [[0, 0], [1, 0], [0, 1]] }); assert.ok(tellCovers(cs, 0, 0) && tellCovers(cs, 2.9, 0) && tellCovers(cs, 0, 2.9) && !tellCovers(cs, 2, 2) && !tellCovers(cs, -1.1, 0));
});

test('one drawing path: every shape and severity drawn with only the plain canvas calls; damage in the game\'s pink; reduced motion holds still; the Close View floor copy fills strong; nothing drawn for an empty pool', () => {
  const pool = tellPool(16); const L = (kind, o) => layTell(pool, 'kaiju', kind, 10, 10, { warn: 1, ...o });
  L('sector', { a: 1, span: .5, r: 5, r0: .4 }); L('edge', { a: 1, from: 1, len: 9, half: .5 }); L('lane', { a: 0, len: 6, half: 1.1 }); L('slash', { a: 2, from: .8, len: 11, half: 1.1 }); L('ring', { r: 2 }); L('shock', { r: 4.6, r0: 2.1 }); L('aim', { r: .6 }); L('zap', { r: 1 });
  layTell(pool, 'unfolder', 'cross', 4, 4, { a: .3, r: 3, cells: [[0, 0], [1, 0], [-1, 0], [0, 1]], warn: 1 }); layTell(pool, 'unfolder', 'hand', 4, 4, { a: .3, len: 18, half: 1.5, clip: 18, warn: 1 });
  layTell(pool, 'belfry', 'inhale', 6, 6, { r: 6, warn: 1 }); layTell(pool, 'gnomon', 'hole', 6, 6, { r: 1, warn: 1 }); layTell(pool, 'errata', 'gaze', 6, 6, { a: 0, span: .3, r: 9, warn: 1 }); layTell(pool, 'gnomon', 'toll', 6, 6, { r: 3, half: .45, warn: 0, total: 1 });
  tickTells(pool, 'kaiju', .5);
  const A = recCtx(); assert.equal(drawBeastTells(A.ctx, pool, 'kaiju', 32, 1000, false), 14);
  const fills = A.ops.filter((o) => o[0] === 'set' && o[1] === 'fillStyle').map((o) => o[2]); assert.ok(fills.includes(DANGER.fill) && fills.some((f) => f.startsWith('rgba(255,80,190,')));
  assert.ok(A.ops.some((o) => o[0] === 'set' && o[1] === 'strokeStyle' && o[2] === FORCE_CUE.edge), 'the pull: pale waves');
  const q1 = recCtx(), q2 = recCtx(); drawBeastTells(q1.ctx, pool, 'kaiju', 32, 1000, true); drawBeastTells(q2.ctx, pool, 'kaiju', 32, 7777, true); assert.deepEqual(q1.ops, q2.ops, 'reduced motion: nothing moves with the clock');
  const m1 = recCtx(), m2 = recCtx(); drawBeastTells(m1.ctx, pool, 'kaiju', 32, 1000, false); drawBeastTells(m2.ctx, pool, 'kaiju', 32, 1400, false); assert.notDeepEqual(m1.ops, m2.ops, 'in motion the force waves run in');
  const cap = recCtx(); drawBeastTells(cap.ctx, pool, 'kaiju', 32, 1000, false, true); assert.ok(cap.ops.some((o) => o[0] === 'set' && o[1] === 'fillStyle' && o[2] === DANGER.fillStrong));
  const z = recCtx(); assert.equal(drawBeastTells(z.ctx, tellPool(4), 'kaiju', 32, 0), 0); assert.equal(z.ops.length, 0);
});

// ------------------------------------------------------------------------------------------------ the floor, in every move
// Each move of each beast alone, headless (a bare world: its pacing 1, the hardest case), its wind-up read as it starts; every tell it
// lays carries a lead (its total) of at least the floor, but a travelling ring's own live band (the Gnomon's Toll: warn 0, the wave).
const LIVE = new Set(['gnomon:toll', 'gnomon:hole', 'lemur:roll']); // the Toll's running wave; Midnight's keyhole (a safe spot, held open while the dark lasts); the rolling boulder's path
test('the floor: every move of the fourteen winds up at least the floor, and every tell it lays leads its blow by at least the floor (bare world)', (t) => noRandom(() => {
  const seen = []; let moves = 0;
  for (const B of BEASTS) for (const id of B.moves) { let started = false;
    for (const half of [false, true]) { if (started) break; const { w, e } = oneMove(B, id, { half }); let last = null;
      run(w, 9, () => { const r = view(B, e); if (r?.move === id && r.phase === 'windup' && last !== r.seq) { last = r.seq; started = true; seen.push([B.id, id, r.total]); assert.ok(r.total >= F - 1e-9, `${B.id} ${id}: wind-up ${r.total}`); }
        for (const q of tellsOf(B, e)) if (q.on && q.t === 0 && q.sev !== 'force' && q.sev !== 'zone' && !LIVE.has(`${B.id}:${q.kind}`)) assert.ok(q.total >= F - 1e-9, `${B.id} ${id}: its ${q.kind} tell leads by ${q.total}`); }); }
    if (started) moves++; }
  t.diagnostic(`moves seen: ${moves}`); assert.ok(moves >= 52, `moves seen: ${moves} (${seen.map((s) => s[1]).join(' ')})`);
}));
test('the floor in the data: every fixed lead the eight give a tell (a stone, a line, an hour, a seed, a shot, wet ink, a zap) is at least the floor', () => {
  const leads = { theorem: UNFOLDER.theorem.tell, umbra: UMBRA.tell, lightning: HOUR_STRIKES.lightning.warn, fire: HOUR_STRIKES.fire.warn, lava: HOUR_STRIKES.lava.warn, ice: HOUR_STRIKES.ice.warn, wind: HOUR_STRIKES.wind.warn,
    fuse: HOUR_STRIKES.grenades.flight + HOUR_STRIKES.grenades.fuse, cog: HOUR_STRIKES.clockwork.windup, guard: HOUR_STRIKES.guardian.windup, seed: KEEL.capsize.seedWarn, lance: KEEL.laser.between, flyLaser: KEEL.flyer.laserWarn, flyRocket: KEEL.flyer.rocketWarn,
    hop: KEEL.hop.air, ink: ERRATA.marginalia.wet, strike: STORMWHEEL.strike.arm, cloud: STORMWHEEL.cloud.arm, zap: KAIJU.zap.warn, aim: KAIJU.conduit.aim, rendRush: REND.rend.charge, rendBackhand: REND.cleave.between };
  for (const [k, v] of Object.entries(leads)) assert.ok(v >= F - 1e-9, `${k}: ${v}`); // (a falling stone's or boulder's lead adds its wind-up: the fights above read those)
  // the raised ones (2026-12-31), and the Theorem's last line still fires inside its active phase
  assert.equal(UNFOLDER.theorem.tell, .62); assert.equal(HOUR_STRIKES.fire.warn, .62); assert.equal(HOUR_STRIKES.wind.warn, .62); assert.equal(HOUR_STRIKES.clockwork.windup, .62); assert.equal(KEEL.laser.between, .62); assert.equal(ERRATA.marginalia.wet, .62); assert.equal(KAIJU.conduit.aim, .62);
  const T = UNFOLDER.theorem; assert.ok((T.lines - 1) * T.stagger + T.tell + T.beam <= UNFOLDER_ATTACKS.unfTheorem.active - .05, 'the last line fires before the Theorem ends');
});

// ------------------------------------------------------------------------------------------------ the tell is the hit
// Each damaging move alone: the Wayfarer stands where the tell will be; on the wind-up's last frame (its aim committed) she is put at a
// sample point and stands still. Just inside a damage tell the blow lands; outside every tell of the move by more than the hit's own
// allowance for her body (its pad) nothing from it lands.
const SKIP = new Set(['gnoStones' /* its hours lay their own tells */, 'gnoMidnight', 'gnoHand', 'gnoToll', 'keelDoors', 'keelTilt', 'keelSlash', 'keelThorn', 'keelHop' /* its tells are laid leap by leap */, 'keelShed' /* boulders roll on after */,
  'keelPull' /* a pull drags her in */, 'keelClamp', 'errFace', 'errRewrite', 'errInk', 'errWall' /* a wall: tested below */, 'swShear', 'swCloud', 'swWhirl' /* it stalks her */, 'sdlDark', 'kjConduit', 'kjZap', 'belInhale', 'belToll' /* rings: jumped by height */, 'belChoir' /* bolts: stopped by its stones */, 'keelLaser' /* its second volley aims afresh */, 'rhCleave' /* its backhand aims afresh, under its own tell (tests/rendhorn.test.ts) */,
  'whaleGuns' /* its crossing pass re-marks a lane through her (tests/beast-tells-2.test.ts) */, 'lnxQuills' /* its ring steers after her while the quills fly */, 'lnxGaze' /* its beams scissor shut on her */]);
const PAD = .5; // the largest allowance any of the eight's hit tests adds for her body (the Stormwheel's debris .6 behind its start aside)
function insidePoint(q) { const c = Math.cos(q.a), s = Math.sin(q.a), at = (u, v) => [q.x + u * c - v * s, q.y + u * s + v * c];
  switch (q.shape) { case 'circle': return [q.x + q.r * .5, q.y]; case 'ring': return [q.x + (q.r + q.r0) / 2, q.y]; case 'band': return [q.x + q.r, q.y];
    case 'lane': case 'capsule': return at((q.from + (q.clip > 0 ? Math.min(q.len, q.clip) : q.len)) / 2, 0); case 'sector': return [q.x + Math.cos(q.a) * (q.r + q.r0) / 2, q.y + Math.sin(q.a) * (q.r + q.r0) / 2];
    case 'cells': return at(q.cells[0][0] * q.r, q.cells[0][1] * q.r); }
}
function outsidePoints(q) { const c = Math.cos(q.a), s = Math.sin(q.a), at = (u, v) => [q.x + u * c - v * s, q.y + u * s + v * c], m = PAD + .3;
  switch (q.shape) { case 'circle': return [[q.x + q.r + m, q.y], [q.x, q.y - q.r - m]]; case 'ring': return [[q.x + q.r + m, q.y]].concat(q.r0 > m + .2 ? [[q.x + q.r0 - m, q.y]] : []);
    case 'lane': case 'capsule': return [at((q.from + q.len) / 2, q.half + m), at((q.from + q.len) / 2, -q.half - m)];
    case 'sector': return [[q.x + Math.cos(q.a + q.span) * q.r * .6 + Math.cos(q.a + q.span + Math.PI / 2) * m, q.y + Math.sin(q.a + q.span) * q.r * .6 + Math.sin(q.a + q.span + Math.PI / 2) * m]];
    case 'cells': return [at(q.cells[0][0] * q.r, q.cells[0][1] * q.r + q.r * 4)]; default: return []; }
}
function probe(B, id, o, place) { // one fight: returns [the tells on the last wind-up frame, hits after she was placed]
  const { w, e } = oneMove(B, id, o); let tells = null, at = -1, end = -1, after = 0;
  run(w, 8, () => { const r = view(B, e); if (tells === null && r?.move === id && r.phase === 'windup' && r.mt <= w.dt * 1.5) { tells = tellsOf(B, e).map((q) => ({ ...q })); at = w.hurts.length; if (place) { const p = place(tells); if (p) { w.player.x = p[0]; w.player.y = p[1]; } } }
    else if (at >= 0 && end < 0 && r?.move !== id) end = w.hurts.length + 0; }); // the move is over: a later one aims afresh
  if (at >= 0) after = w.hurts.slice(at, end < 0 ? undefined : end).filter((h) => h.by === e.id && h.source === id).length; return { tells, after }; // its own blows (not the storm's strikes)
}
test('the tell is the hit: for every damaging move of the fourteen, just inside its damage tell the blow lands, outside all its tells it misses', (t) => noRandom(() => {
  let checked = 0, inside = 0, outside = 0;
  for (const B of BEASTS) for (const id of B.moves) { if (SKIP.has(id)) continue;
    const o = { player: id === 'kjGrab' || id === 'kjTail' || id === 'unfCrown' ? { x: 16, y: 15.2 } : { x: 16, y: 18 }, half: id === 'belFlail' };
    const base = probe(B, id, o, null); if (!base.tells) continue; const dmg = base.tells.filter((q) => q.sev === 'blow' || q.sev === 'heavy'); if (!dmg.length) continue; checked++;
    for (const q of dmg) { const p = insidePoint(q); const r = probe(B, id, o, () => p); assert.ok(r.after > 0, `${B.id} ${id}: inside its ${q.kind} (${q.shape}) at ${p.map((v) => v.toFixed(2))} the blow lands`); inside++; }
    for (const q of dmg) for (const p of outsidePoints(q)) { if (base.tells.some((t) => tellCovers(t, p[0], p[1], PAD + .25))) continue; if (p[0] < 1 || p[1] < 1 || p[0] > 30 || p[1] > 30) continue;
      const r = probe(B, id, o, () => p); assert.equal(r.after, 0, `${B.id} ${id}: outside every tell (${q.kind} ${q.shape}) at ${p.map((v) => v.toFixed(2))} nothing lands`); outside++; } }
  t.diagnostic(`moves ${checked}, inside ${inside}, outside ${outside}`); assert.ok(checked >= 30 && inside >= 35 && outside >= 30, `moves ${checked}, inside ${inside}, outside ${outside}`);
}));
test('the tell is the hit, by hand: the Folio Wall\'s collapse covers its ring; the Joka\'s slam shock ring and its charges\' body sweep; the Belfry\'s toll reach and choir lanes', () => {
  const T = (o) => Object.assign(freshTell(), { on: true }, o);
  // the Errata's collapse: dd < radius + pad strikes (errata-moves.ts errWall); its tell, the disc of `radius`
  const W = ERRATA.wall; assert.ok(tellCovers(T({ shape: 'circle', r: W.radius }), W.radius - .01, 0) && !tellCovers(T({ shape: 'circle', r: W.radius }), W.radius + W.pad + .01, 0, W.pad));
  // the Joka's shock ring runs from .6 r to `ring` (band either side): beyond its landing circle the tell covers to ring + band
  const S = KAIJU.slam; assert.ok(S.ring + S.band > S.r && tellCovers(T({ shape: 'ring', r: S.ring + S.band, r0: S.r }), S.ring, 0));
  // the Belfry's toll rings roll out to `radius` and strike `band` either side
  const L = BELFRY.toll; assert.ok(tellCovers(T({ shape: 'circle', r: L.radius + L.band }), L.radius + L.band * .9, 0));
});

// ------------------------------------------------------------------------------------------------ each beast draws its tells through the one path
test('each beast\'s ground draws its tells through the one path (every move, reduced motion too)', () => noRandom(() => {
  for (const B of BEASTS) { let drew = 0;
    for (const id of B.moves) { const { w, e } = oneMove(B, id); run(w, 4, (t) => { if (Math.round(t * 30) % 10) return; for (const quiet of [false, true]) { const R = recCtx(false); B.ground(R.ctx, e, 32, w.now, { quiet, player: w.player }); if (tellsOf(B, e).length) drew++; } }); }
    assert.ok(drew > 4, `${B.id}: drew its tells (${drew})`); }
}));

// ------------------------------------------------------------------------------------------------ saves: old pools resume
test('saves: a beast saved mid-tell with an older marks pool (no tell records) resumes: the reload clears every tell, the pool is made again, it fights on', () => noRandom(() => {
  for (const B of BEASTS) { const id = B.moves[0], { w, e } = oneMove(B, id), K = B.key || 'marks'; run(w, 1.2);
    const saved = JSON.parse(JSON.stringify(e)); const Fx = saved[B.fx]; assert.ok(Fx && Array.isArray(Fx[K]), B.id);
    Fx[K] = Fx[K].map((q) => ({ on: true, kind: q.kind || 'old', x: 1, y: 1, a: 0, r: 1, warn: .4, total: 1, t: 0, unknown: 7 })); // the shape of a pool before beast tells
    saved.unknownField = 'kept'; resetPackRuntime(saved);
    const w2 = world(); w2.enemies.push(saved); run(w2, 3);
    assert.ok(isTellPool(saved[B.fx][K], BEAST_TELL_KINDS[B.id].cap), `${B.id}: its pool is a tell pool again`); assert.equal(saved.unknownField, 'kept');
    assert.ok(saved[B.fx][K].every((q) => q.tv === BEAST_TELLS.version), `${B.id}: no old record survives`); }
}));
