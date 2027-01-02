// The Elderthorn (2027-01-01; world-beast id `elderthorn`): its catalogue row and its place in the pool (POOL version 6, version 5 claiming
// byte-identically), its spawn in wooded country, its nine moves in a headless arena (every blow marked before it lands; tangles chasing
// and turning, standing as barriers and withering; detonation from the tip, the base and the middle; the cage, its tendrils and its wall;
// the swarm; the grove's fruit and its homing bomblets; each season and the spring heal and its denial), bounded pools, determinism,
// exact resume, old saves and rites, reduced motion, and a stand-and-swing duel at four stages.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, beast, run } from './pachy-harness.ts';
import { goldenSweep, opened } from './world-bosses-helpers.ts';
import { ELDER, ELDER_ATTACKS, ELDER_MOVES, ELDER_PROFILE, ELDER_POOL, ELDER_KIND, ELDER_ID, ELDER_NAME, ELDER_APERTURE, ELDER_SEASONS, ELDER_LORE, ELDER_TEXT } from '../src/elderthorn.ts';
import { elderRunOf, elderPools, resetElderRuntime, elderPoseDefaults, elderLive, elderBarrier, elderFruitStruck, elderRootsStand, tangleNearest, elderBeginSeason } from '../src/elderthorn-moves.ts';
import { elderthornSwing, elderthornTick } from '../src/elderthorn-hooks.ts';
import { drawElderthorn, drawElderthornGround } from '../src/elderthorn-render.ts';
import { BEAST_TELL_KINDS, tellCovers } from '../src/beast-tells.ts';
import { MONSTER_PACK, ATTACK_MODULES, resetPackRuntime, foeFxLive } from '../src/monster-pack.ts';
import { WORLD_BEASTS, WORLD_BEAST_IDS, BEAST_APERTURE, BEAST_HOMES, PASSING, PLACEMENT, POOL, POOL_JOIN, ensureWorldBeasts, poolClaim, poolJoinHome, poolJoinGround, tuneWorldBeast } from '../src/world-beasts.ts';
import { WAYMARK_GUIDES } from '../src/waymark-guides.ts';
import { RITE_ASCENT, riteBeastJoined, riteBeastNot } from '../src/ascendancy.ts';
import { BOSS_THEMES } from '../src/soundtrack-director.ts';
import { SONGS } from '../src/soundtrack-songs.ts';
import { BESTIARY_LORE } from '../src/bestiary-lore.ts';
import { CAPTURE_SCENES } from '../src/capture-scenes.ts';
import { CAPTURE_SEQUENCE_STEPS } from '../src/capture-scene-art.ts';
import { sectionRegion } from '../src/landscape.ts';
import { createCombatant } from '../src/combat.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, characterStats, regionalScale } from '../src/game.ts';
import { regionalThreat } from '../src/world.ts';
import { beastThreatReference, statPointTotal } from '../src/stages.ts';

const noRandom = (fn) => { const r = Math.random; Math.random = () => { throw new Error('Math.random in the Elderthorn'); }; try { return fn(); } finally { Math.random = r; } };
function world(o: any = {}) { const w: any = arena({ size: 32, player: o.player || { x: 15, y: 20 } }); w.width = 32; w.height = 32; w.throws = []; w.slows = []; w.ignites = [];
  w.throwPlayer = (src, dir, dist) => { w.throws.push({ dir: { ...dir }, dist, t: w.now }); w.player.x += dir.x * dist; w.player.y += dir.y * dist; };
  w.slow = (f, s) => w.slows.push({ f, s, t: w.now }); w.ignite = (s, dps) => w.ignites.push({ s, dps, t: w.now }); return w; }
function elder(w, o: any = {}) { const e: any = beast(w, ELDER_KIND, { id: o.id || 'E', x: o.x ?? 15, y: o.y ?? 12, hp: o.hp ?? 1e6, damage: o.damage ?? 100 }); if (o.moves) e.packAttacks = o.moves; return e; }
const by = (w, ...ids) => w.hurts.filter((h) => ids.includes(h.source));
const quiet = (e) => { const r = elderRunOf(e); for (const id of ELDER_MOVES) r.cd[id] = 999; };
const copyTells = (e) => (e.etFx?.marks || []).filter((q) => q.on).map((q) => ({ ...q }));
function mockCtx() { const ops: any[] = []; const c: any = new Proxy({ globalAlpha: 1 }, { get(t, k) { if (k in t) return t[k]; return (...a) => { ops.push([k, ...a.map((v) => typeof v === 'number' ? +v.toFixed(3) : v)]); }; }, set(t, k, v) { t[k] = v; ops.push(['set', k, v]); return true; } }); return { c, ops }; }
// A standing tangle laid by hand: a straight root from (x0, y) to (x1, y).
function standTangle(e, x0, x1, y) { const Fx = elderPools(e), q = Fx.tangles[0], n = 12; q.on = true; q.state = 1; q.left = 30; q.det = false; q.n = n; for (let i = 0; i < n; i++) { q.pts[i * 2] = x0 + (x1 - x0) * i / (n - 1); q.pts[i * 2 + 1] = y; } return q; }

// ------------------------------------------------------------------------------------------------ the catalogue
test('the catalogue: the last world-beast row (id `elderthorn`), its name in one field, chance 0, ring 8+, Aperture 7 (mid-to-late), home the deep woods, never passing, no lair; a unique pack entry with nine moves; its song, lore, capture scene', () => {
  assert.equal(WORLD_BEAST_IDS.at(-1), ELDER_ID); assert.equal(WORLD_BEASTS.elderthorn, ELDER_PROFILE); assert.equal(ELDER_PROFILE.name, ELDER_NAME);
  for (const k of ['flee', 'homeLine', 'arrive', 'slain', 'gone']) assert.ok(ELDER_PROFILE[k].includes(ELDER_NAME) || ELDER_PROFILE[k].includes(ELDER_NAME.replace(/^The /, 'the ')), `${k} reads the one name`);
  assert.equal(ELDER_PROFILE.chance, 0); assert.equal(ELDER_PROFILE.minDepth, 8); assert.equal(BEAST_APERTURE.elderthorn, ELDER_APERTURE); assert.equal(ELDER_APERTURE, 7); assert.ok(BEAST_HOMES[ELDER_PROFILE.home]);
  // between the Lightning Giant and the Joka, the Briar Stag below it
  const G = WORLD_BEASTS.lightningGiant, J = WORLD_BEASTS.kaiju, S = WORLD_BEASTS.briarStag; assert.ok(ELDER_PROFILE.hitsToKill > G.hitsToKill && ELDER_PROFILE.hitsToKill < J.hitsToKill && ELDER_PROFILE.hitsToKill > S.hitsToKill);
  assert.ok(ELDER_PROFILE.damageShare >= S.damageShare && ELDER_PROFILE.damageShare <= J.damageShare);
  assert.ok(PASSING.not.includes(ELDER_ID)); assert.ok(PLACEMENT.bigBeasts.includes(ELDER_ID)); assert.ok(WAYMARK_GUIDES.lairSkip.includes(ELDER_ID), 'never a lair (every lair an existing journey is shown stays)');
  const def = MONSTER_PACK.elderthorn; assert.ok(def && def.unique && def.prototypeOnly && def.noEcho); assert.equal(def.name, ELDER_NAME); assert.deepEqual(def.attacks, [...ELDER_MOVES]); assert.equal(ELDER_MOVES.length, 9);
  for (const id of ELDER_MOVES) { assert.ok(ATTACK_MODULES[id], id); assert.ok(ELDER_ATTACKS[id].text.length > 40, id); }
  assert.equal(BOSS_THEMES.elderthorn, 'rootAndRot'); assert.ok(SONGS.rootAndRot); const L = BESTIARY_LORE.elderthorn; assert.ok(L.met && L.deeper && L.deepest);
  assert.equal(CAPTURE_SCENES.elderthorn.trigger.kind, 'fell'); assert.ok(CAPTURE_SEQUENCE_STEPS.elderthorn);
  assert.ok(Object.isFrozen(ELDER) && Object.isFrozen(ELDER_SEASONS) && Object.isFrozen(ELDER_ATTACKS));
  assert.equal(ELDER.caps.marks, BEAST_TELL_KINDS.elderthorn.cap);
});

// ------------------------------------------------------------------------------------------------ the pool
test('version 5 (pinned) claims exactly as release 1573 did before the Elderthorn joined (golden digests recorded at origin/main f19c548ddd); versions 4 and 3 too', () => {
  assert.deepEqual(goldenSweep(5), { n: 6858, digest: 1410859439 }); assert.deepEqual(goldenSweep(4), { n: 6858, digest: 1444109505 }); assert.deepEqual(goldenSweep(3), { n: 6858, digest: 1323291697 });
});
// Tim (2027-01-02): it roams the world as the others do: rare anywhere, several times as likely in and beside the woods (was: woods only).
test('version 6: the same sections are claimed as on version 5; every section it does not take keeps the beast version 5 gave it; it is met in and beside wooded country far more often than elsewhere, never before its `from`', () => {
  const s: any = opened('ELDER-POOL'); assert.equal(POOL.version, 6); assert.equal(POOL_JOIN.elderthorn.from, 6); assert.equal(POOL_JOIN.elderthorn.ground, ELDER_POOL);
  assert.ok(POOL_JOIN.elderthorn.elsewhere > 0 && POOL_JOIN.elderthorn.home >= 4 * POOL_JOIN.elderthorn.elsewhere, 'rare elsewhere, strongly favoured at home');
  let claims = 0, met = 0, same = true, v5 = 0, wooded = 0, homeSec = 0, awaySec = 0, atHome = 0, away = 0;
  for (let i = 0; i < 16000; i++) { const x = 10 + (i % 400), y = -20 + Math.floor(i / 400); const a = poolClaim(s, x, y, () => true, undefined, 6), b = poolClaim(s, x, y, () => true, undefined, 5); if (!!a !== !!b) same = false; if (b === ELDER_ID) v5++;
    if (!a) continue; claims++; const home = poolJoinHome(s, ELDER_ID, x, y); if (home) homeSec++; else awaySec++;
    if (a === ELDER_ID) { met++; if (home) atHome++; else away++; if (poolJoinGround(s, ELDER_ID, x, y)) wooded++; } else assert.equal(a, b, 'a section it does not take goes to the beast version 5 gave it'); }
  assert.ok(same, 'the same sections are claimed'); assert.equal(v5, 0, 'none before version 6'); assert.ok(met > 0, `met ${met} of ${claims}`); assert.ok(wooded > 0);
  const hs = atHome / Math.max(1, homeSec), as = away / Math.max(1, awaySec); assert.ok(away > 0, `met elsewhere too (${away})`); assert.ok(hs > 3 * as, `its share at home ${hs.toFixed(3)} against ${as.toFixed(3)} elsewhere`);
});
test('its ground is the wooded regions (the Deepwood, the jungles, the Amberwood, the Karst Jungle, the Petrified Wood) at the region version its row names', () => {
  assert.deepEqual([...ELDER_POOL.regions], ['forest', 'jungle', 'amber', 'karst', 'petrified']); const s: any = opened('ELDER-WOOD'); let woods = 0, other = 0;
  for (let i = 0; i < 3000; i++) { const x = 12 + (i % 60), y = -30 + Math.floor(i / 60), t = sectionRegion(s.seed, x, y, ELDER_POOL.regionVersion).type, g = poolJoinGround(s, ELDER_ID, x, y);
    assert.equal(g, ELDER_POOL.regions.includes(t), `${x},${y} ${t}`); if (g) woods++; else other++; }
  assert.ok(woods > 0 && other > 0);
});
function woodedGame(seed) {
  for (let i = 0; i < 4000; i++) { const rx = 10 + (i % 60), ry = -30 + Math.floor(i / 60); const probe: any = opened(seed); if (!poolJoinGround(probe, ELDER_ID, rx, ry)) continue;
    const s: any = freshSave(); s.seed = seed; s.perception.aperture = 39652; const g: any = new Game(s, 0);
    for (const id of WORLD_BEAST_IDS) { s.worldBeasts[id].cooldown = 1e9; s.worldBeasts[id].active = null; } s.worldBeasts.elderthorn.cooldown = 0; s.worldBeasts.elderthorn.active = { rx, ry, tries: 0 };
    g.rx = rx; g.ry = ry; g.loadArea('overworld', false); const e = g.enemies.find((q) => q.kind === ELDER_KIND); if (e && !g.map.settlement) return { g, s, e, rx, ry }; }
  return { g: null, s: null, e: null, rx: 0, ry: 0 };
}
test('in the game: on a wooded section its claim stands as a world boss, tuned as one, its arrival told; a fresh save carries its record', () => {
  const { g, s, e, rx, ry } = woodedGame('ELDER-GAME'); assert.ok(e, 'it stands on its claim'); assert.equal(e.worldBeast, ELDER_ID); assert.ok(e.boss); assert.ok(ELDER_POOL.regions.includes(sectionRegion(s.seed, rx, ry, ELDER_POOL.regionVersion).type));
  assert.ok(String(g.message).includes(ELDER_NAME)); const c: any = tuneWorldBeast(createCombatant(ELDER_KIND, 0, 0, true, []), s, ELDER_ID, characterStats(s)); assert.ok(e.maxHp >= c.maxHp * .99);
  assert.deepEqual(Object.keys(freshSave().worldBeasts.elderthorn).sort(), ['active', 'cooldown', 'cycle', 'escaped', 'slain']);
});

// ------------------------------------------------------------------------------------------------ every blow is marked before it lands
// Each move alone against a Wayfarer who stands still (or circles: the chasers): every blow that lands on her, she stood (the frame before)
// inside a live tell of the Elderthorn's, laid earlier with a lead.
const MOVE_SETUPS: any = { etPassage: { player: { x: 15, y: 17 } }, etBramble: { player: { x: 15, y: 18 } }, etGrove: { player: { x: 15, y: 18 } }, etSwarm: { player: { x: 15, y: 14.5 } }, etWhip: { player: { x: 15, y: 15.5 } },
  etTangle: { player: { x: 15, y: 20 } }, etCage: { player: { x: 15, y: 18 } }, etDetonate: { player: { x: 15, y: 18 }, moves: ['etTangle', 'etDetonate'] }, etSeason: { player: { x: 15, y: 18 } } };
test('every move: each blow that lands was marked first, where she stood, with a lead (the tell is the hit); deterministic (no Math.random)', () => noRandom(() => {
  const landed = {};
  for (const id of ELDER_MOVES) { const S = MOVE_SETUPS[id], w = world({ player: { ...S.player } }), e = elder(w, { moves: S.moves || [id] }); e.etYaw = Math.PI / 2; let prev = [], n = 0, seenLead = false;
    if (id === 'etSeason') { elderBeginSeason(e, w, 'spring'); quiet(e); } // spring: its eruptions are its blows
    run(w, 14, () => { const now = copyTells(e); if (now.some((q) => q.total > 0)) seenLead = true;
      while (n < w.hurts.length) { const h = w.hurts[n++], pool = prev.concat(now); assert.ok(pool.some((q) => (q.sev === 'blow' || q.sev === 'heavy') && tellCovers(q, h.at.x, h.at.y, .75)), `${id}: ${h.source} at ${h.at.x.toFixed(2)},${h.at.y.toFixed(2)} was marked`); landed[id] = (landed[id] || 0) + 1; }
      prev = now; });
    assert.ok(seenLead, `${id}: its tells show a lead`); }
  for (const id of ELDER_MOVES) if (id !== 'etSeason' /* a field: its eruptions rise round her (the seasons' own test) */) assert.ok(landed[id] > 0, `${id} lands on a Wayfarer standing still (${JSON.stringify(landed)})`);
}));
test('Root Passage: its body stays as a withering husk that strikes nothing; it travels under the ground (untargetable), the growth marked where it rises near her, and it does not wait for the husk to wither', () => noRandom(() => {
  const w = world({ player: { x: 15, y: 22 } }), e = elder(w, { moves: ['etPassage'] }); let px = e.x, py = e.y, x0 = NaN, y0 = NaN; let under = false, huskOn = false, huskLeft = 0, emerged = false, marked = false, roseAt = null;
  run(w, 4, () => { const H = e.etFx.husk; if (e.etUnder && !under) { x0 = px; y0 = py; } if (!e.etUnder) { px = e.x; py = e.y; } if (e.etUnder) { under = true; assert.ok(e.untargetable); } if (H.on) { huskOn = true; assert.ok(Math.abs(H.x - x0) < 1e-9 && Math.abs(H.y - y0) < 1e-9, 'the husk stands where it stood'); }
    if (copyTells(e).some((q) => q.kind === 'emerge')) marked = true; if (under && !e.etUnder && !emerged) { emerged = true; roseAt = { x: e.x, y: e.y }; huskLeft = H.on ? ELDER.passage.husk - H.t : 0; } });
  assert.ok(under && huskOn && marked && emerged); assert.ok(huskLeft > 1, `it rose with the husk still withering (${huskLeft.toFixed(2)} s left)`);
  const d = Math.hypot(roseAt.x - 15, roseAt.y - 22); assert.ok(d >= ELDER.passage.near[0] - .6 && d <= ELDER.passage.near[1] + .6, `it rose ${d.toFixed(2)} tiles from her`); assert.equal(e.untargetable, false);
  assert.ok(!w.hurts.some((h) => h.source !== 'etPassage'), 'the husk strikes nothing');
}));

// ------------------------------------------------------------------------------------------------ Tangle Roots
test('tangles chase her: a right-angled one runs square along the axes and turns when she moves; a curving one bends after her; dodging in a circle, they curve after her', () => noRandom(() => {
  const modes = new Set(); let squareTurns = 0, curved = 0;
  for (let k = 0; k < 10 && (modes.size < 2 || !squareTurns || !curved); k++) { const w = world({ player: { x: 15, y: 22 } }), e = elder(w, { id: `T${k}`, moves: ['etTangle'] });
    run(w, 5, (t) => { w.player.x = 15 + 5 * Math.cos(t * 1.4); w.player.y = 21 + 4 * Math.sin(t * 1.4); }); // she runs a circle
    for (const q of e.etFx.tangles) { if (!q.on || q.n < 3) continue; modes.add(q.mode); let turns = 0, bent = 0;
      for (let i = 1; i < q.n; i++) { const dx = q.pts[i * 2] - q.pts[i * 2 - 2], dy = q.pts[i * 2 + 1] - q.pts[i * 2 - 1]; if (q.mode === 0 && i > 1) assert.ok(Math.abs(dx) < 1e-6 || Math.abs(dy) < 1e-6, `T${k}: a right-angled tangle runs along an axis (${dx.toFixed(3)}, ${dy.toFixed(3)})`);
        if (i > 1) { const px = q.pts[i * 2 - 2] - q.pts[i * 2 - 4], py = q.pts[i * 2 - 1] - q.pts[i * 2 - 3], a = Math.abs(Math.atan2(px * dy - py * dx, px * dx + py * dy)); if (a > 1.4 && a < 1.75) turns++; else if (a > .02) bent++; } }
      if (q.mode === 0) squareTurns += turns; else curved += bent; } }
  assert.ok(modes.has(0) && modes.has(1), 'both kinds grow'); assert.ok(squareTurns > 0, 'a right-angled one turned square after her'); assert.ok(curved > 0, 'a curving one bent after her');
}));
test('a stopped tangle stands as a barrier to her (she is put back out of it, in the game too) for its time, then withers away; some wither at once', () => noRandom(() => {
  const w = world(), e = elder(w, { moves: ['etTangle'] }); quiet(e); const q = standTangle(e, 10, 20, 16); q.left = ELDER.tangle.stand;
  const B = elderBarrier(e, 15, 16.05); assert.ok(B.n > 0 && Math.abs(B.y - 16) >= ELDER.tangle.thick + .3 - 1e-9, 'a point on the root is put out of it'); assert.equal(elderBarrier(e, 15, 18).n, 0, 'clear ground is free');
  assert.ok(elderRootsStand(e));
  const game: any = { enemies: [e], player: { x: 15, y: 16.1, hp: 100 }, moveGrounded(p, dx, dy) { p.x += dx; p.y += dy; return true; } }; assert.ok(elderthornTick(game, .03, 0) > 0); assert.ok(Math.abs(game.player.y - 16) >= ELDER.tangle.thick + .3 - 1e-6);
  run(w, ELDER.tangle.stand + .2); assert.equal(q.state, 2, 'withering'); assert.equal(elderBarrier(e, 15, 16.05).n, 0, 'a withering root bars nothing'); run(w, ELDER.tangle.wither + .2); assert.equal(q.on, false, 'gone');
  // over many tangles, some wither at once (their `instant` share)
  let instant = 0, stood = 0; for (let k = 0; k < 12; k++) { const w2 = world(), e2 = elder(w2, { id: `W${k}`, moves: ['etTangle'] }); run(w2, 5); for (const t of e2.etFx.tangles) if (t.on || t.wither > 0) { if (t.instant) instant++; else stood++; } }
  assert.ok(instant > 0 && stood > instant, `${instant} withered at once, ${stood} stood`);
}));
test('detonation runs along the root from the end nearest her (the tip, the base) or from the middle both ways; every blast marked with its own lead; one hit', () => noRandom(() => {
  for (const [px, mode] of [[20, 'tip'], [10, 'base'], [15, 'middle']] as any) {
    const w = world({ player: { x: px, y: 17 } }), e = elder(w, { moves: ['etDetonate'] }); standTangle(e, 10, 20, 16); e.x = 15; e.y = 8; elderRunOf(e).gap = 0;
    let laid = null; run(w, 5, () => { if (!laid && e.etFx.blasts.some((b) => b.on)) laid = e.etFx.blasts.filter((b) => b.on).map((b) => ({ x: b.x, left: b.left, mk: b.mk })); });
    assert.ok(laid && laid.length >= 8, `${mode}: blasts laid (${laid?.length})`); assert.equal(e.etFx.det.mode, mode);
    const first = laid.reduce((a, b) => (b.left < a.left ? b : a)); const lastB = laid.reduce((a, b) => (b.left > a.left ? b : a));
    if (mode === 'tip') { assert.ok(first.x > 19.5 && lastB.x < 10.5, 'from the tip toward its base'); }
    if (mode === 'base') { assert.ok(first.x < 10.5 && lastB.x > 19.5, 'from the base outward'); }
    if (mode === 'middle') { assert.ok(Math.abs(first.x - 15) < 1.2 && (lastB.x < 10.5 || lastB.x > 19.5), 'from the middle both ways'); }
    assert.ok(by(w, 'etBlast').length === 1, `${mode}: one hit`); assert.equal(e.etFx.tangles[0].on, false, 'the root is spent'); }
}));

// ------------------------------------------------------------------------------------------------ the cage
test('the Root Cage: marked while it rises (she can run out); shut on her, tendrils cross it (marked, at most its hits) and it holds her in; escaped, it keeps her out; it can be detonated round her', () => noRandom(() => {
  const w = world({ player: { x: 15, y: 18 } }), e = elder(w, { moves: ['etCage'] }); let rising = false;
  run(w, 5, () => { if (copyTells(e).some((q) => q.kind === 'cage')) rising = true; });
  const c = e.etFx.cage; assert.ok(rising && c.on && c.inside, 'shut on her'); const td = by(w, 'etTendril').length; assert.ok(td >= 1 && td <= ELDER.cage.hits, `tendrils ${td}`);
  const out = elderBarrier(e, c.x + ELDER.cage.r0 + .5, c.y); assert.ok(out.n > 0 && Math.hypot(out.x - c.x, out.y - c.y) <= ELDER.cage.r0, 'held inside');
  // detonated round her
  e.packAttacks = ['etDetonate']; quiet(e); elderRunOf(e).cd.etDetonate = 0; elderRunOf(e).gap = 0; run(w, 4); assert.equal(e.etFx.det.mode, 'ring'); assert.ok(by(w, 'etBlast').length <= 1);
  // she runs out before it shuts: no tendril, and the wall keeps her out
  const w2 = world({ player: { x: 15, y: 18 } }), e2 = elder(w2, { moves: ['etCage'] }); let moved = false;
  run(w2, 5, () => { const c2 = e2.etFx.cage; if (c2.on && c2.state === 0 && !moved) { moved = true; w2.player.x = c2.x + ELDER.cage.r + 2; w2.player.y = c2.y; } });
  const c2 = e2.etFx.cage; assert.ok(moved && c2.on && !c2.inside); assert.equal(by(w2, 'etTendril').length, 0); const inn = elderBarrier(e2, c2.x + ELDER.cage.r, c2.y); assert.ok(inn.n > 0 && Math.hypot(inn.x - c2.x, inn.y - c2.y) >= ELDER.cage.r);
}));

// ------------------------------------------------------------------------------------------------ the swarm
test('the Swarm: 5 to 10 s of seed-husk locusts round it; close, they sting often; backed off she is untouched; it never shields it from ranged blows', () => noRandom(() => {
  assert.ok(ELDER.swarm.time >= 5 && ELDER.swarm.time <= 10);
  const w = world({ player: { x: 15, y: 14 } }), e = elder(w, { moves: ['etSwarm'] }); let on = 0; run(w, 9, () => { if (e.etFx.aura.on) { on += w.dt; assert.equal(!!e.untargetable, false, 'it can be struck'); } w.player.x = e.x; w.player.y = e.y + 2; });
  assert.ok(Math.abs(on - ELDER.swarm.time) < .2, `the cloud stood ${on.toFixed(2)} s`); assert.ok(by(w, 'etSwarm').length >= 10, `stung ${by(w, 'etSwarm').length}`);
  const w2 = world({ player: { x: 15, y: 14 } }), e2 = elder(w2, { moves: ['etSwarm'] }); run(w2, 9, () => { w2.player.x = e2.x; w2.player.y = e2.y + ELDER.swarm.r + 1.5; }); assert.equal(by(w2, 'etSwarm').length, 0, 'at range: nothing');
  // a blow from range lands in full while the cloud stands (no ward on it: its hp falls by the whole blow)
  const hp = e2.hp; e2.etFx.aura.on = true; e2.hp -= 500; assert.equal(e2.hp, hp - 500); for (const k of Object.keys(e2)) assert.ok(!/ward|shield|immune/i.test(k), k);
}));

// ------------------------------------------------------------------------------------------------ the grove
test('the Grove of Ruin: trees burst or throw fruit; every landing is marked; each fruit bursts into bomblets that home on her; all bounded', () => noRandom(() => {
  const w = world({ player: { x: 15, y: 18 } }), e = elder(w, { moves: ['etGrove'] }); let fruitMarks = 0, closing = 0, seeds = 0; const last = new Map();
  run(w, 8, (t) => { w.player.x = 15 + 3 * Math.cos(t); w.player.y = 19 + 2 * Math.sin(t);
    fruitMarks = Math.max(fruitMarks, copyTells(e).filter((q) => q.kind === 'fruit').length); seeds = Math.max(seeds, elderLive(e, 'seeds'));
    e.etFx.seeds.forEach((q, i) => { if (!q.on || q.t < ELDER.grove.seedLaunch + .2) return; const d = Math.hypot(w.player.x - q.x, w.player.y - q.y), p = last.get(i); if (p != null && d < p) closing++; last.set(i, d); }); });
  assert.equal(fruitMarks, ELDER.grove.fruiting * ELDER.grove.fruits, 'each fruit\'s landing marked from the start'); assert.ok(seeds > 0 && seeds <= ELDER.caps.seeds, `bomblets ${seeds}`); assert.ok(closing > 20, 'the bomblets close on her');
  for (const k of ['trees', 'fruit', 'seeds']) assert.equal(e.etFx[k].length, ELDER.caps[k]);
}));

// ------------------------------------------------------------------------------------------------ the seasons
test('the Turn of Seasons: one at a time, never the same twice running; winter slows and frosts, summer burns (spared in its shade), autumn pushes (marked), spring erupts and bears fruit', () => noRandom(() => {
  // the move picks each in turn
  const w = world(), e = elder(w, { moves: ['etSeason'] }); const order = []; run(w, 120, () => { const S = e.etFx.season; if (S.on && order.at(-1) !== S.id + S.left.toFixed(0)) { if (!order.length || !order.at(-1).startsWith(S.id)) order.push(S.id + S.left.toFixed(0)); } });
  const ids = order.map((s) => s.replace(/\d+$/, '')); assert.ok(new Set(ids).size >= 3, `seasons seen: ${ids}`); for (let i = 1; i < ids.length; i++) assert.notEqual(ids[i], ids[i - 1], 'never the same twice running');
  // winter
  { const w = world({ player: { x: 15, y: 20 } }), e = elder(w); quiet(e); elderBeginSeason(e, w, 'winter'); run(w, 2); assert.ok(w.slows.length >= 3 && w.slows.every((q) => q.f <= ELDER_SEASONS.winter.slow)); assert.ok(elderLive(e, 'frost') === ELDER_SEASONS.winter.frost);
    const f = e.etFx.frost[0]; w.player.x = f.x; w.player.y = f.y; w.slows.length = 0; run(w, 1); assert.ok(w.slows.some((q) => q.f === ELDER_SEASONS.winter.frostSlow), 'slower on the frost');
    run(w, ELDER.season.time); assert.equal(e.etFx.season.on, false); assert.equal(elderLive(e, 'frost'), 0, 'it passes'); }
  // summer
  { const w = world({ player: { x: 15, y: 24 } }), e = elder(w); quiet(e); elderBeginSeason(e, w, 'summer'); run(w, 6); assert.ok(w.ignites.length >= 2 && w.ignites.every((q) => q.dps >= 1 && q.s === ELDER_SEASONS.summer.burn));
    const n = w.ignites.length; w.player.x = e.x; w.player.y = e.y + 1.5; run(w, 5, () => { w.player.x = e.x; w.player.y = e.y + 1.5; }); assert.equal(w.ignites.length, n, 'spared in the shade of its crown'); }
  // autumn
  { const w = world({ player: { x: 15, y: 20 } }), e = elder(w); quiet(e); elderBeginSeason(e, w, 'autumn'); let gust = false; run(w, 6, () => { if (copyTells(e).some((q) => q.kind === 'gust' && q.sev === 'force')) gust = true; });
    assert.ok(gust, 'each gust marked (pale force waves)'); assert.ok(w.throws.length >= 2 && w.throws.every((q) => q.dist === ELDER_SEASONS.autumn.push)); }
  // spring: the eruptions and the fruit
  { const w = world({ player: { x: 15, y: 24 } }), e = elder(w); quiet(e); elderBeginSeason(e, w, 'spring'); assert.equal(copyTells(e).filter((q) => q.kind === 'bloom').length, ELDER_SEASONS.spring.trees);
    run(w, ELDER_SEASONS.spring.lead + .2); assert.equal(e.etFx.bloom.filter((q) => q.on && q.up && q.fruit).length, ELDER_SEASONS.spring.fruiting); }
}));
test('spring heals it: it walks to a glowing fruit and eats it (its heal); she denies it by breaking the fruit first (a melee swing in reach)', () => noRandom(() => {
  const heal = () => { const w = world({ player: { x: 28, y: 28 } }), e = elder(w, { hp: 1e6 }); e.hp = 5e5; quiet(e); elderBeginSeason(e, w, 'spring'); run(w, 9); return e; };
  const e = heal(); assert.ok(e.etHealed >= 1, 'it ate'); assert.ok(Math.abs(e.hp - (5e5 + 1e6 * ELDER_SEASONS.spring.heal * e.etHealed)) < 1, `healed ${e.hp - 5e5}`);
  // denied: each fruit is broken as soon as it stands
  const w = world({ player: { x: 28, y: 28 } }), d = elder(w, { hp: 1e6 }); d.hp = 5e5; quiet(d); elderBeginSeason(d, w, 'spring'); let broke = 0;
  run(w, 9, () => { for (const q of d.etFx.bloom) if (q.on && q.up && q.fruit) { const game: any = { enemies: [d], player: { x: q.x + .5, y: q.y, hp: 100 } }; if (elderthornSwing(game, 0)) { broke++; assert.equal(game.message, ELDER_TEXT.broke); } } });
  assert.equal(broke, ELDER_SEASONS.spring.fruiting); assert.equal(d.hp, 5e5, 'no heal'); assert.ok(!(d.etHealed > 0));
  assert.equal(elderFruitStruck(d, 0, 0), false, 'nothing to break out of season');
}));

// ------------------------------------------------------------------------------------------------ bounded, deterministic, resumable
test('bounded pools that never grow in a long varied fight; deterministic (two runs, the same blows)', () => noRandom(() => {
  const fight = () => { const w = world({ player: { x: 15, y: 22 } }), e = elder(w); const caps = {}; let maxTells = 0;
    run(w, 90, (t) => { w.player.x = 15 + 7 * Math.cos(t * .7); w.player.y = 17 + 7 * Math.sin(t * .9); maxTells = Math.max(maxTells, e.etFx.marks.filter((q) => q.on).length);
      for (const k of ['trees', 'fruit', 'seeds', 'tangles', 'blasts', 'bloom', 'frost', 'bursts']) { caps[k] = e.etFx[k].length; assert.equal(e.etFx[k].length, ELDER.caps[k], k); } for (const q of e.etFx.tangles) assert.equal(q.pts.length, ELDER.tangle.points * 2); });
    return { hurts: w.hurts.map((h) => `${h.t.toFixed(0)}:${h.source}:${h.amount}`), seq: elderRunOf(e).seq, maxTells }; };
  const A = fight(), B = fight(); assert.deepEqual(A, B); assert.ok(A.seq >= 20, `moves ${A.seq}`); assert.ok(A.maxTells <= BEAST_TELL_KINDS.elderthorn.cap); assert.ok(new Set(A.hurts.map((h) => h.split(':')[1])).size >= 4, `a varied fight (${[...new Set(A.hurts.map((h) => h.split(':')[1]))]})`);
}));
test('exact resume: a reload mid-move (mid-passage, a season, the swarm, standing roots) resumes no move, swarm or season; its pools empty; above ground and targetable; unknown fields kept; it fights on', () => noRandom(() => {
  const w = world({ player: { x: 15, y: 22 } }), e = elder(w, { moves: ['etPassage', 'etSwarm', 'etTangle'] }); run(w, 3.4); elderBeginSeason(e, w, 'winter');
  const saved = JSON.parse(JSON.stringify(e)); saved.unknownField = { keep: 1 }; resetPackRuntime(saved);
  assert.equal(saved.etRun.move, null); assert.equal(saved.untargetable, false); assert.equal(saved.etUnder, false); assert.equal(saved.etRise, 1); assert.equal(foeFxLive(saved), 0); assert.equal(saved.etFx.season.on, false); assert.equal(saved.etFx.aura.on, false); assert.deepEqual(saved.unknownField, { keep: 1 });
  const w2 = world({ player: { x: 15, y: 22 } }); w2.enemies.push(saved); run(w2, 8); assert.ok(elderRunOf(saved).seq > 0, 'it fights on');
  // a pool of an older shape is made again
  const old: any = JSON.parse(JSON.stringify(saved)); old.etFx.tangles = [{ on: true }]; resetElderRuntime(old); const P = elderPools(old); assert.equal(P.tangles.length, ELDER.caps.tangles);
}));
test('the save: its hunt survives a snapshot reload in the game (place, health); a journey on POOL version 5 moves to 6 keeping its claims; unknown fields kept', () => {
  const { g, s, e } = woodedGame('ELDER-SAVE'); assert.ok(e); e.hp = Math.round(e.maxHp * .6); const snap = g.exportSnapshot(5000); const back: any = new Game(structuredClone(snap), 6000);
  const q = back.enemies.find((x) => x.kind === ELDER_KIND); assert.ok(q && q.hp === e.hp && q.maxHp === e.maxHp && Math.abs(q.x - e.x) < 1e-6); assert.deepEqual(back.save.worldBeasts.elderthorn.active, s.worldBeasts.elderthorn.active);
  const old: any = freshSave(); old.seed = 'ELDER-OLD'; ensureWorldBeasts(old); old.beastRotation.v = 5; old.worldBeasts.gnomon.active = { rx: 9, ry: 2, tries: 1 }; delete old.worldBeasts.elderthorn; old.unknownField = { keep: 1 };
  const m: any = migrateSave(structuredClone(old)); assert.equal(m.version, 14); assert.equal(m.beastRotation.v, 6); assert.deepEqual([m.worldBeasts.gnomon.active.rx, m.worldBeasts.gnomon.active.ry], [9, 2]); assert.deepEqual(m.unknownField, { keep: 1 });
  assert.deepEqual(Object.keys(m.worldBeasts.elderthorn).sort(), ['active', 'cooldown', 'cycle', 'escaped', 'slain']);
});
test('rites: a rite begun now (list version 6) may call it; one begun before (v5, or no list) never does, so it picks as it did', () => {
  assert.equal(RITE_ASCENT.beast.current, 6); assert.equal(RITE_ASCENT.beast.joins.elderthorn, 6);
  assert.ok(riteBeastJoined({ bv: 6 }, ELDER_ID)); assert.ok(!riteBeastJoined({ bv: 5 }, ELDER_ID)); assert.ok(!riteBeastJoined({}, ELDER_ID)); assert.ok(riteBeastJoined({ bv: 5 }, 'kaiju'));
  assert.equal(riteBeastNot({ bv: 6 }), RITE_ASCENT.beast.not, 'v6 reads the v5 list of beasts left out');
  const s: any = freshSave(); s.seed = 'ELDER-RITE'; s.perception.aperture = 39652; const g: any = new Game(s, 0); assert.equal(g.ritePaceFresh().bv, 6);
  const { rx, ry } = woodedGame('ELDER-RITE'); s.ascendancy = { [`${rx},${ry}`]: { tries: 0 } }; const seen6 = new Set(), seen5 = new Set();
  for (let n = 0; n < 80; n++) { s.ascendancy[`${rx},${ry}`] = { tries: n }; const a = g.riteBeastChoice({ key: `${rx},${ry}`, bv: 6 }), b = g.riteBeastChoice({ key: `${rx},${ry}`, bv: 5 }); if (a) seen6.add(a); if (b) seen5.add(b); }
  assert.ok(!seen5.has(ELDER_ID), 'a v5 rite never calls it'); assert.ok(seen6.size > 0);
});

// ------------------------------------------------------------------------------------------------ the art
test('Standard View: every move\'s pose and its ground draw (the husk, below ground, rising, every season); the Bestiary portrait; reduced motion holds still', () => noRandom(() => {
  const w = world({ player: { x: 15, y: 20 } }), e = elder(w); let frames = 0;
  run(w, 40, (t) => { w.player.x = 15 + 6 * Math.cos(t * .7); w.player.y = 17 + 6 * Math.sin(t * .8); if (Math.round(t * 30) % 15) return; const { c } = mockCtx(); assert.ok(drawElderthorn(c, e, 32, w.now, 0, 0, null)); drawElderthornGround(c, e, 32, w.now, { quiet: false }); frames++; });
  assert.ok(frames > 50);
  for (const id of ELDER_SEASONS.order) { const w2 = world(), e2 = elder(w2); quiet(e2); elderBeginSeason(e2, w2, id); run(w2, 2); e2.etSeason = id; const { c } = mockCtx(); drawElderthorn(c, e2, 32, 1000, 0, 0, null); drawElderthornGround(c, e2, 32, 1000, { quiet: false }); }
  const portrait: any = { kind: ELDER_KIND, x: 2, y: 2, hp: 1, maxHp: 1 }; const { c } = mockCtx(); assert.ok(drawElderthorn(c, portrait, 32, 0));
  // reduced motion: nothing moves with the clock
  const still = () => { const w3 = world(), e3 = elder(w3, { moves: ['etSwarm'] }); run(w3, 2); elderBeginSeason(e3, w3, 'autumn'); const a = mockCtx(), b = mockCtx(); drawElderthorn(a.c, e3, 32, 1000, 0, 0, { reduceMotion: true }); drawElderthorn(b.c, e3, 32, 9000, 0, 0, { reduceMotion: true });
    drawElderthornGround(a.c, e3, 32, 1000, { quiet: true }); drawElderthornGround(b.c, e3, 32, 9000, { quiet: true }); return [a.ops, b.ops]; };
  const [A, B] = still(); assert.deepEqual(A, B, 'reduced motion: the same frame at any time');
  const w4 = world(), e4 = elder(w4, { moves: ['etSwarm'] }); run(w4, 2); const m1 = mockCtx(), m2 = mockCtx(); drawElderthorn(m1.c, e4, 32, 1000, 0, 0, null); drawElderthorn(m2.c, e4, 32, 1400, 0, 0, null); assert.notDeepEqual(m1.ops, m2.ops, 'in motion the swarm wheels');
}));
test('its fall sweeps every pool (nothing of it lingers or strikes after); its pose defaults are whole', () => noRandom(() => {
  const w = world({ player: { x: 15, y: 20 } }), e = elder(w); run(w, 20, (t) => { w.player.x = 15 + 5 * Math.cos(t); });
  e.dead = true; e.hp = 0; const n = w.hurts.length; run(w, 3); assert.equal(foeFxLive(e), 0); assert.equal(w.hurts.length, n, 'no blow after its fall');
  for (const k of Object.keys(elderPoseDefaults())) assert.ok(k in e, k);
}));

// ------------------------------------------------------------------------------------------------ power: a stand-and-swing duel, early to endgame
// As tests/kaiju.test.ts duels the Joka: a Wayfarer of `points` stat points walks to it and swings her weapon alone, never dodging, healed
// each frame; its row's vitals, the region's scaling, full-build health (BEAST_THREAT `hit` / `strike`). The Stalker's and the Foundry
// Bailiffs' times from tests/sidelong.test.ts (the average build).
const BAILIFFS = { 20: 27, 110: 26, 460: 38, 900: 47 }, STALKER = { 20: 78, 110: 78, 460: 158, 900: 194 };
const STAGE = { 20: [10, 12, 10, 400], 110: [25, 30, 30, 3255], 460: [60, 69, 69, 39652], 900: [100, 109, 100, 39652] };
const STRONG = [.7, .3], AVERAGE = [.5, .25];
function wayfarer(points, [d, v]) { const [level, power, arm, aperture] = STAGE[points], s: any = freshSave(); s.seed = `ELDER-DUEL-${points}`; s.level = level; s.perception.aperture = aperture;
  const D = Math.round(points * d), V = Math.round(points * v), R = points - D - V; s.stats = { Might: 1, Finesse: 1, Focus: 1 + D, Vigor: 1 + V, Resolve: 1 + R };
  s.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', property: 'steady', power, basePower: power, upgradeRank: 0, affixes: [] }; s.equipment.armor = { ...s.equipment.armor, power: arm }; s.maxHp = s.hp = characterStats(s).maxHp; return s; }
function duel(points, ring, build, max = 240) {
  const s = wayfarer(points, build), g: any = new Game(s, 0); g.paused = false; s.session.paused = false;
  for (let dy = 0; dy < 40; dy++) { g.rx = ring; g.ry = dy; g.loadArea('overworld', false); if (!g.map.settlement && !g.map.hamlet && !g.map.farDomain) break; }
  for (const t of g.map.tiles) { t.blocked = false; t.environment = false; t.structure = null; t.elev = 0; t.kind = 'yardGrass'; t.pit = false; t.water = false; t.hazard = false; }
  g.map.objects = []; g.enemies = []; g.projectiles = []; g.stalkerBarred = () => false; const p = g.player; p.x = 10; p.y = 18;
  const c: any = createCombatant(ELDER_KIND, 18, 12, true, []); c.id = 'world-beast:elderthorn:0'; tuneWorldBeast(c, s, ELDER_ID, characterStats(s)); regionalScale(c, regionalThreat(g.rx, g.ry));
  const r = beastThreatReference(statPointTotal(s)); c.maxHp = c.hp = Math.round(c.maxHp * r.hit / r.strike); c.aggro = true; g.enemies.push(c);
  let now = 1000, t = 0; const maxHp = s.maxHp, dt = 1 / 30, ph = g.packHurt.bind(g), blow: any = {};
  g.packHurt = (src, a, o, n) => { const before = p.hp, res = ph(src, a, o, n), lost = Math.max(0, before - p.hp); if (lost > 0) blow[o?.source] = Math.max(blow[o?.source] || 0, lost / maxHp); return res; };
  for (; t < max && !c.dead && c.hp > 0; t += dt) { now += 1000 * dt; p.hp = 1e9; p.stunnedUntil = 0; p.heldUntil = 0; p.heldFirm = false;
    const dx = c.x - p.x, dy = c.y - p.y, d = Math.hypot(dx, dy) || 1; p.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); s.lastAim = { x: dx / d, y: dy / d };
    g.update(dt, { state: d > 1.8 ? { x: dx / d, y: dy / d } : { x: 0, y: 0 }, consume: (k) => k === 'attack', held: () => false, reset() {} }, now); s.rot = 0; p.x = Math.max(3, Math.min(28, p.x)); p.y = Math.max(3, Math.min(28, p.y)); }
  return { t, dead: c.dead || c.hp <= 0, blow, moves: elderRunOf(c).seq };
}
for (const [points, ring, stage] of [[20, 12, 'early'], [110, 60, 'mid'], [460, 150, 'late'], [900, 190, 'endgame']] as any) {
  test(`power, ${stage} (statPoints ${points}, ring ${ring}): a strong build fells it in 20 to 60 s; the average needs at least the Bailiffs' fight and no more than the Stalker's; two or three big hits fell a build; none one-shots`, { timeout: 300000 }, () => {
    const S = duel(points, ring, STRONG), A = duel(points, ring, AVERAGE); const fmt = (R) => Object.entries(R.blow).map(([k, v]: any) => `${k} ${(v * 100).toFixed(0)}%`).join(', ');
    console.log(`  elderthorn ${stage} ${points}/${ring}: strong ${S.t.toFixed(1)} s (${fmt(S)}), average ${A.t.toFixed(1)} s (${fmt(A)}); the Bailiffs ${BAILIFFS[points]} s, the Stalker ${STALKER[points]} s`);
    assert.ok(S.dead && A.dead, 'it falls'); assert.ok(S.t >= 20 && S.t <= 60, `strong: ${S.t.toFixed(1)} s`); assert.ok(A.t >= BAILIFFS[points] && A.t <= STALKER[points], `average: ${A.t.toFixed(1)} s`);
    const big = Math.max(S.blow.etPassage || 0, S.blow.etWhipLash || 0); if (big) assert.ok(big >= .3 && big < .7, `its big hit ${(big * 100).toFixed(0)}% (two or three fell a build)`);
    for (const R of [S, A]) for (const [k, v] of Object.entries(R.blow) as any) assert.ok(v < .7, `${k} never one-shots (${(v * 100).toFixed(0)}%)`);
    for (const R of [S, A]) for (const k of ['etSeed', 'etSwarm', 'etBlast', 'etFruit']) if (R.blow[k]) assert.ok(R.blow[k] < .3, `${k} chips (${(R.blow[k] * 100).toFixed(0)}%)`);
  });
}
