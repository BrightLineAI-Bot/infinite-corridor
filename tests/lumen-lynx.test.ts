// Lumenlynx (Tim, 2026-12-29; id lumenLynx): its data and pool row (lumen-lynx.ts, world-beasts.ts POOL_JOIN at POOL version 5, version 4
// claims byte-identically to release 1520), its runtime (lumen-lynx-moves.ts: every move marked before it lands, bounded pools, hashed
// choices, the drill never turning the body over, a reload resuming no move), the new beasts' kin join (beast-kin.ts: the cats come into
// the Questing Beast's and the Stalker's fights, the kin into each other's, once a fight, kept across a reload), its Echo Starquill, its
// art in both views, and a duel at four stages against a strong and an average build (the Mountain Turtle's and the Bailiffs' times).
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, beast, run } from './pachy-harness.ts';
import { goldenSweep, GOLDEN, opened } from './world-bosses-helpers.ts';
import { LYNX, LYNX_ATTACKS, LYNX_MOVES, LYNX_CHOSEN, LYNX_PROFILE, LYNX_CAPS, LYNX_POOL, LYNX_KIND, LYNX_ID, LYNX_APERTURE, LYNX_NAME, STARQUILL, STARQUILL_ECHO_ID } from '../src/lumen-lynx.ts';
import { lynxRunOf, resetLynxRuntime, lynxLive, lynxDeathSweep } from '../src/lumen-lynx-moves.ts';
import { lynxDodge, lynxEngaged, lynxTick } from '../src/lumen-lynx-hooks.ts';
import { drawLynx, drawLynxGround } from '../src/lumen-lynx-render.ts';
import { lynxMesh, createLynxTrack, sampleLynx, LYNX_SKELETON } from '../src/close-view-beast-lynx.ts';
import { BEAST_SLOT } from '../src/close-view-beast-rig.ts';
import { CLOSE_VIEW_BEASTS } from '../src/close-view-beasts.ts';
import { LYNX_JOIN, lynxJoinPrey, lynxJoinRoll, lynxJoinRoom, lynxJoinTick, lynxJoinersTick, lynxRestore, ensureLynxJoins } from '../src/lumen-lynx-join.ts';
import { MONSTER_PACK, ATTACK_MODULES, packDeathFrame, foeFxLive } from '../src/monster-pack.ts';
import { WORLD_BEASTS, WORLD_BEAST_IDS, BEAST_APERTURE, PASSING, POOL, POOL_JOIN, NEW_BEAST_KIN, NEW_BEAST_OUTRIDERS, poolClaim, poolJoinHome, beastClaimChance, tuneWorldBeast } from '../src/world-beasts.ts';
import { WAYMARK_GUIDES } from '../src/waymark-guides.ts';
import { ECHOES } from '../src/echoes.ts';
import { BESTIARY_LORE } from '../src/bestiary-lore.ts';
import { createCombatant } from '../src/combat.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, characterStats, regionalScale } from '../src/game.ts';
import { regionalThreat } from '../src/world.ts';
import { beastThreatReference, statPointTotal } from '../src/stages.ts';

const noRandom = (fn) => { const r = Math.random; Math.random = () => { throw new Error('Math.random in Lumenlynx'); }; try { return fn(); } finally { Math.random = r; } };
function world(o: any = {}) { const w: any = arena({ size: 32, player: o.player || { x: 15, y: 16 } }); w.width = 32; w.height = 32; return w; }
const fakeCtx = () => new Proxy({} as any, { get: (o, k) => (k in o ? o[k] : typeof k === 'string' && /^(create|measure)/.test(k) ? () => ({ addColorStop() {}, width: 10 }) : () => {}), set: (o, k, v) => { o[k] = v; return true; } });
const lynxIn = (w, o: any = {}) => { const e: any = beast(w, LYNX_KIND, { id: o.id || 'L', x: o.x ?? 15, y: o.y ?? 10, hp: o.hp ?? 1e6, damage: o.damage ?? 100 }); if (o.moves) e.packAttacks = o.moves; return e; };

// ------------------------------------------------------------------------------------------------ the catalogue
test('the catalogue: a world-beast row after every older beast, at chance 0, Aperture 6; a unique pack entry; never passing or called by a lair; its moves, big hits and chip; a bare name', () => {
  assert.ok(WORLD_BEAST_IDS.indexOf(LYNX_ID) > WORLD_BEAST_IDS.indexOf('sidelong'), 'listed after every older beast, with its new kin'); assert.equal(WORLD_BEASTS.lumenLynx, LYNX_PROFILE); assert.equal(LYNX_PROFILE.chance, 0); assert.equal(LYNX_NAME, 'Lumenlynx');
  for (const k of ['flee', 'homeLine', 'arrive', 'slain', 'gone']) assert.ok(!/the Lumenlynx/i.test(LYNX_PROFILE[k]), `${k}: Tim (2026-12-29): plain Lumenlynx, never "the"`);
  assert.equal(BEAST_APERTURE.lumenLynx, LYNX_APERTURE); assert.ok(PASSING.not.includes(LYNX_ID)); assert.ok(WAYMARK_GUIDES.lairSkip.includes(LYNX_ID));
  const P = MONSTER_PACK.lumenLynx; assert.ok(P && P.unique && P.prototypeOnly && P.noEcho); assert.deepEqual(P.attacks, [...LYNX_MOVES]); assert.ok(!/the Lumenlynx/i.test(P.lore) && P.name === 'Lumenlynx');
  for (const id of LYNX_MOVES) { assert.equal(ATTACK_MODULES[id], LYNX_ATTACKS[id]); assert.ok(LYNX_ATTACKS[id].text.length > 20, id); }
  assert.deepEqual([...LYNX_CHOSEN].sort(), ['lnxAfter', 'lnxBreath', 'lnxBurrow', 'lnxDrill', 'lnxGaze', 'lnxPounce', 'lnxQuills', 'lnxRake']);
  for (const id of ['lnxBreath', 'lnxDrill', 'lnxStarfall']) assert.ok(LYNX_ATTACKS[id].big && LYNX_ATTACKS[id].damage >= 1.3, `${id} is a big hit`);
  for (const id of ['lnxRake', 'lnxGaze', 'lnxQuills', 'lnxAfterRake', 'lnxMeteor', 'lnxBurrowRake']) assert.ok(LYNX_ATTACKS[id].damage <= .6, `${id} chips`);
  for (const id of LYNX_CHOSEN) assert.ok(LYNX_ATTACKS[id].windup >= .5, `${id} is marked at least half a second`);
  assert.ok(BESTIARY_LORE.lumenLynx?.met.includes('Questing Beast') && BESTIARY_LORE.lumenLynx.met.includes('Stalker'), 'its lore: the Questing Beast\'s outrider, hunting beside the Stalker');
  assert.ok(ECHOES[STARQUILL_ECHO_ID] && ECHOES[STARQUILL_ECHO_ID].certain && ECHOES[STARQUILL_ECHO_ID].trigger === 'dodge');
  assert.deepEqual([...NEW_BEAST_KIN], ['lumenLynx', 'gnashmane', 'kaiju']); assert.ok(NEW_BEAST_OUTRIDERS.includes('lumenLynx'));
});

// ------------------------------------------------------------------------------------------------ the pool: version 5, older versions unchanged
test('the pool: version 5 (a fresh journey); version 4 claims byte-identically to origin/main 254ae30015 (release 1520), and 3 and 2 as before', () => {
  assert.equal(POOL.version, 6 /* POOL version 6: the Elderthorn (2027-01-01) */); assert.equal(freshSave().beastRotation.v, 6 /* POOL version 6 (2027-01-01) */); const J = POOL_JOIN.lumenLynx; assert.equal(J.from, 5); assert.equal(J.ground, LYNX_POOL); assert.ok(J.home >= 4 * J.elsewhere);
  assert.equal(beastClaimChance(LYNX_ID, 40, 5), 0, 'it adds nothing to a section\'s claim total');
  assert.deepEqual(goldenSweep(4), { n: 6858, digest: 1444109505 }); assert.deepEqual(goldenSweep(3), GOLDEN[3]); assert.deepEqual(goldenSweep(2), GOLDEN[2]);
});
test('version 5 against version 4: the same sections are claimed; every one Lumenlynx does not take keeps its beast; it is met at home and elsewhere, several times as often at home', () => {
  const s = opened('LNX-SHARE'); let same = true, moved = 0, homeClaims = 0, awayClaims = 0, home = 0, away = 0;
  for (let i = 0; i < 24000; i++) { const x = 10 + (i % 400), y = -30 + Math.floor(i / 400), a = poolClaim(s, x, y, () => true, undefined, 5), was = poolClaim(s, x, y, () => true, undefined, 4);
    if (!!a !== !!was) same = false; if (!a) continue; if (a !== was && !(POOL_JOIN[a]?.from >= 5)) moved++; /* only the beasts of version 5 take sections */ const h = poolJoinHome(s, LYNX_ID, x, y); if (h) homeClaims++; else awayClaims++; if (a === LYNX_ID) { if (h) home++; else away++; } }
  assert.ok(same, 'the total is untouched'); assert.equal(moved, 0);
  const hs = home / homeClaims, as = away / awayClaims; console.log(`  Lumenlynx: home ${home}/${homeClaims} (${(hs * 100).toFixed(1)}%), elsewhere ${away}/${awayClaims} (${(as * 100).toFixed(1)}%)`);
  assert.ok(home > 5 && away > 5 && hs > 3 * as, 'met at home and elsewhere, most at home'); const share = homeClaims / (homeClaims + awayClaims); assert.ok(share > .05 && share < .5, `its home is part of the world (${share.toFixed(2)})`);
});
test('a journey on version 4 moves to version 5 on load, claims, met and slain records kept; it gains an empty record; idempotent', () => {
  const s: any = opened('LNX-MIG'); s.beastRotation = { v: 4, sections: 500, lastMet: { voidWalker: 400 }, later: 'kept' }; s.worldBeasts.voidWalker = { ...s.worldBeasts.voidWalker, active: { rx: 30, ry: 4, tries: 0 }, cycle: 3, slain: 1 }; delete s.worldBeasts.lumenLynx;
  const m: any = migrateSave(JSON.parse(JSON.stringify(s))); assert.equal(m.beastRotation.v, 6 /* POOL version 6 (2027-01-01) */); assert.deepEqual(m.beastRotation.lastMet, { voidWalker: 400 }); assert.equal(m.beastRotation.later, 'kept');
  assert.deepEqual(m.worldBeasts.voidWalker.active, s.worldBeasts.voidWalker.active); assert.ok(m.worldBeasts.lumenLynx && m.worldBeasts.lumenLynx.active === null); assert.equal(m.lynxJoined, undefined, 'no join record until it comes');
  const again: any = migrateSave(JSON.parse(JSON.stringify(m))); assert.deepEqual(again.beastRotation, m.beastRotation);
});

// ------------------------------------------------------------------------------------------------ the runtime
test('a long fight: every move it picks is used, its pools stay bounded, one actor, no Math.random, the same fight twice is the same', () => {
  const fight = () => noRandom(() => { const w = world(), e: any = lynxIn(w), seen = new Set(), log = []; let last = -1, max = 0;
    run(w, 150, () => { const r = lynxRunOf(e); if (r.move && r.seq !== last) { last = r.seq; seen.add(r.move); }
      for (const k of ['marks', 'quills', 'meteors', 'bursts', 'streak', 'images']) { const n = lynxLive(e, k); assert.ok(n <= LYNX_CAPS[k], `${k} ${n}`); } max = Math.max(max, w.enemies.length);
      w.player.x = 15 + 6 * Math.sin(w.now / 2600); w.player.y = 16 + 5 * Math.cos(w.now / 3900); });
    for (const h of w.hurts) log.push(`${h.source}@${Math.round(h.t)}`); return { seen, log, max }; });
  const a = fight(), b = fight(); assert.deepEqual(a.log, b.log, 'deterministic'); assert.equal(a.max, 1, 'one actor: it summons nothing');
  for (const id of LYNX_CHOSEN) assert.ok(a.seen.has(id), `${id} used`); assert.ok(a.log.length > 20);
});
test('telegraphs: each blow lands only after its mark (or its aiming beam) has stood at least its wind-up', () => {
  for (const id of ['lnxQuills', 'lnxBreath', 'lnxDrill', 'lnxPounce', 'lnxRake', 'lnxAfter', 'lnxGaze']) {
    const w = world(), e: any = lynxIn(w, { moves: [id], y: id === 'lnxRake' ? 14.5 : 10 }); let firstMark = -1, firstHit = -1;
    run(w, 6, () => { const on = e.lnxFx.marks.some((q) => q.on) || e.lnxBeam > 0; if (on && firstMark < 0) firstMark = w.now; if (w.hurts.length && firstHit < 0) firstHit = w.now; });
    assert.ok(firstHit > 0, `${id} landed (standing still)`); assert.ok(firstMark >= 0 && firstHit - firstMark >= LYNX_ATTACKS[id].windup * 1000 - 40, `${id}: marked ${(firstHit - firstMark).toFixed(0)} ms ahead`); }
});
test('Starquill Volley: the quills fly out on every side and converge on one ring; out of the ring before they meet and none lands', () => {
  const w = world(), e: any = lynxIn(w, { moves: ['lnxQuills'] }); let spread = 0, out = false;
  run(w, 4, () => { const r = lynxRunOf(e); const live = e.lnxFx.quills.filter((u) => u.on && !u.done); if (live.length > 3) { let minA = 9, maxA = -9; for (const u of live) { const a = Math.atan2(u.cy - u.sy, u.cx - u.sx); minA = Math.min(minA, a); maxA = Math.max(maxA, a); } spread = Math.max(spread, maxA - minA); }
    if (r.move === 'lnxQuills' && r.phase === 'active' && r.d.st > LYNX.quills.flight * LYNX.quills.track + .05 && !out) { out = true; w.player.x += 3; } });
  assert.ok(spread > 2, `they fly out on every side (${spread.toFixed(2)} rad)`); assert.equal(w.hurts.length, 0, 'out of the ring when they met');
});
test('Comet Drill: the drill form, and the body is never turned over (its facing holds along the lane while it drives)', () => {
  const w = world(), e: any = lynxIn(w, { moves: ['lnxDrill'] }); let drove = 0; const faces = new Set();
  run(w, 3, () => { const r = lynxRunOf(e); if (r.move === 'lnxDrill' && r.phase === 'active') { drove++; assert.equal(e.lnxDrill, 1); assert.equal(e.lnxAct, 'drill'); faces.add(e.lnxFaceA.toFixed(3)); } });
  assert.ok(drove > 3); assert.ok(faces.size <= 2, 'it faces down its lane, no spin'); assert.ok(w.hurts.some((h) => h.source === 'lnxDrill'));
});
test('Underdrive: out of reach underground, it erupts on a marked ring, rakes, dives and erupts again; sometimes it rises into the sky and Starfall rains marked meteors round its landing', () => {
  let sky = 0, plain = 0;
  for (let k = 0; k < 10; k++) { const w = world(), e: any = lynxIn(w, { moves: ['lnxBurrow'], id: `L${k}` }); let ok = true, erupts = 0, metMax = 0, sawSky = false;
    run(w, 9, () => { const r = lynxRunOf(e); if (e.lnxHide > .9 && !e.untargetable && r.d.step !== 'dive' && r.d.step !== 'rake') ok = false; erupts = Math.max(erupts, r.d.erupts || 0); metMax = Math.max(metMax, lynxLive(e, 'meteors')); if (r.d.step === 'sky') sawSky = true; });
    assert.ok(ok, 'hidden means untargetable'); assert.equal(erupts, LYNX.burrow.times); assert.ok(w.hurts.some((h) => h.source === 'lnxBurrow'));
    if (sawSky) { sky++; assert.ok(metMax > 0 && metMax <= LYNX.burrow.meteors); assert.ok(w.hurts.filter((h) => h.source === 'lnxMeteor').length <= LYNX.burrow.meteorHits); } else plain++; }
  assert.ok(sky > 0 && plain > 0, `both endings (${sky} into the sky, ${plain} not)`);
});
test('Violet Afterimage: the image charges and rakes; below half health two images come', () => {
  for (const [hp, n] of [[1e6, 1], [4e5, 2]]) { const w = world(), e: any = lynxIn(w, { moves: ['lnxAfter'] }); e.maxHp = 1e6; e.hp = hp; let most = 0;
    run(w, 4, () => { most = Math.max(most, lynxLive(e, 'images')); }); assert.equal(most, n); assert.ok(w.hurts.some((h) => h.source === 'lnxAfter' || h.source === 'lnxAfterRake')); }
});
test('a reload mid-move resumes nothing: on its feet, on the ground, targetable, pools empty', () => {
  const w = world(), e: any = lynxIn(w, { moves: ['lnxBurrow'] }); run(w, 2.1, () => {}); assert.ok(e.lnxHide > .5 && e.untargetable);
  const saved = JSON.parse(JSON.stringify(e)); resetLynxRuntime(saved); assert.equal(saved.lnxRun.move, null); assert.equal(saved.untargetable, false); assert.equal(saved.lnxHide, 0); assert.equal(saved.lnxAir, 0);
  for (const k of ['marks', 'quills', 'meteors', 'images']) assert.equal(lynxLive(saved, k), 0);
});

test('its death: nothing lingers. Felled mid-Starfall, mid-volley or mid-afterimage, its quills, meteors, images, beams, marks and streak are gone at once; none strikes after; the ground draws nothing', () => {
  for (const [id, at] of [['lnxQuills', 2.4], ['lnxAfter', 2.2], ['lnxBurrow', 6.5], ['lnxBreath', 2], ['lnxDrill', 2]]) {
    const w = world(), e: any = lynxIn(w, { moves: [id] }); e.maxHp = 1e6; if (id === 'lnxBurrow') e.hp = 3e5; run(w, at, () => {});
    let live = 0; for (const k of ['marks', 'quills', 'meteors', 'images', 'streak', 'bursts']) live += lynxLive(e, k); live += e.lnxBeam ? 1 : 0;
    e.dead = true; e.hp = 0; const hits = w.hurts.length; run(w, 3, () => packDeathFrame(e, w)); /* release 1521's death sweep (monster-pack.ts DEATH_SWEEP: game.ts runs it for every fallen foe) */
    for (const k of ['marks', 'quills', 'meteors', 'images', 'streak', 'bursts']) assert.equal(lynxLive(e, k), 0, `${id}: ${k} swept (${live} live when it fell)`);
    assert.equal(e.lnxBeam, 0); assert.equal(e.untargetable, false); assert.equal(e.lnxHide, 0); assert.equal(w.hurts.length, hits, `${id}: nothing strikes after its fall`);
    assert.equal(foeFxLive(e), 0, `${id}: no pooled effect of it lives (DEATH_SWEEP)`); const c: any = fakeCtx(); assert.equal(drawLynxGround(c, e, 32, w.now, {}), false); }
  { const w = world(), e: any = lynxIn(w, { moves: ['lnxQuills'] }); run(w, 2.4, () => {}); e.dead = true; lynxTick({ enemies: [e] }, 1 / 30); assert.equal(lynxLive(e, 'quills'), 0, 'and its own frame hook sweeps it too'); }
  assert.equal(lynxDeathSweep(lynxDeathSweep({ kind: LYNX_KIND })).untargetable, false, 'idempotent, and safe on a bare record');
});

// ------------------------------------------------------------------------------------------------ the kin join
test('the kin join: a kin\'s, the Stalker\'s or the Questing Beast\'s fight may bring it, at Gnashmane\'s chances; rolled once a fight (hashed); never into its own fight or a joiner\'s; the caps count every kin joiner', () => {
  const at = { x: 15, y: 16 }, rate = (kind) => { let n = 0; for (let i = 0; i < 2000; i++) if (lynxJoinRoll('KIN-RATE', `prey-${i}`, kind)) n++; return n / 2000; };
  for (const kind of ['kin', 'stalker', 'questing']) { const r = rate(kind); assert.ok(Math.abs(r - LYNX_JOIN.chance[kind]) < .04, `${kind}: ${r}`); assert.equal(lynxJoinRoll('KIN-RATE', 'p', kind), lynxJoinRoll('KIN-RATE', 'p', kind)); }
  assert.deepEqual(LYNX_JOIN.chance, { kin: .3, stalker: .14, questing: .12 }); assert.equal(LYNX_JOIN.maxKin, 2); assert.equal(LYNX_JOIN.maxOutrider, 1);
  const prey = (o) => ({ id: 'p', aggro: true, x: 15, y: 12, hp: 9, ...o });
  assert.equal(lynxJoinPrey([prey({ worldBeast: 'gnashmane', kind: 'gnashmane' })], at)?.kind, 'kin'); assert.equal(lynxJoinPrey([prey({ stalker: true, kind: 'stalker' })], at)?.kind, 'stalker');
  assert.equal(lynxJoinPrey([prey({ questingBeast: true, kind: 'questingBeast' })], at)?.kind, 'questing');
  assert.equal(lynxJoinPrey([prey({ worldBeast: 'lumenLynx', kind: 'lumenLynx' })], at), null, 'never its own fight'); assert.equal(lynxJoinPrey([prey({ worldBeast: 'gnashmane', kind: 'gnashmane', kinJoinOf: 'q' })], at), null, 'never a joiner\'s');
  assert.equal(lynxJoinPrey([prey({ worldBeast: 'sidelong', kind: 'sidelong' })], at), null, 'not an older beast\'s'); assert.equal(lynxJoinPrey([prey({ stalker: true, stalkerDecoy: true })], at), null);
  assert.ok(lynxJoinRoom([], 'kin') && lynxJoinRoom([], 'stalker')); assert.ok(!lynxJoinRoom([{ kinJoinOf: 'p', kind: 'gnashmane' }], 'stalker'), 'one outrider at most, whichever cat came first');
  assert.ok(lynxJoinRoom([{ kinJoinOf: 'p', kind: 'gnashmane' }], 'kin')); assert.ok(!lynxJoinRoom([{ kinJoinOf: 'p' }, { kinJoinOf: 'q' }], 'kin'), 'two kin joiners at most'); assert.ok(!lynxJoinRoom([{ kind: LYNX_KIND }], 'kin'), 'never a second Lumenlynx');
});
test('the kin join in the Game: a Stalker fight brings Lumenlynx in with a roar after its delay, once; tuned as its roaming beast with no hunt and no pay; kept across a reload; it leaves when the fight is over', () => {
  let seed = null; for (let i = 0; i < 400 && !seed; i++) if (lynxJoinRoll(`KIN-G-${i}`, 'stalker-1-0', 'stalker')) seed = `KIN-G-${i}`; assert.ok(seed);
  const s: any = freshSave(); s.seed = seed; s.perception.aperture = 1e6; const g: any = new Game(s, 0); g.paused = false; s.session.paused = false;
  for (let dy = 0; dy < 40; dy++) { g.rx = 40; g.ry = dy; g.loadArea('overworld', false); if (!g.map.settlement && !g.map.hamlet && !g.map.farDomain) break; }
  g.enemies = []; const p = g.player; p.x = 15; p.y = 16;
  const st: any = { id: 'stalker-1-0', kind: 'stalker', stalker: true, aggro: true, x: 15, y: 12, hp: 1e9, maxHp: 1e9, dead: false }; g.enemies.push(st);
  const kit = { make: (k, x, y) => createCombatant(k, x, y, false, []), stats: () => characterStats(s), prep: (c) => g.scaleToRegion(c), open: () => true };
  let came = null, t = 0; for (; t < 20 && !came; t += 1 / 30) came = lynxJoinTick(g, 1 / 30, kit);
  assert.ok(came && came.kind === LYNX_KIND, 'it came'); assert.ok(t >= LYNX_JOIN.after - .05, `after its delay (${t.toFixed(1)} s)`); assert.ok(came.kinArriving > 0 && came.kinJoinOf === 'stalker-1-0' && came.noRewards && !came.worldBeast);
  assert.ok(came.maxHp > 0 && came.damage > 0 && Math.hypot(came.x - p.x, came.y - p.y) > 5, 'tuned, and off screen'); assert.ok(/Lumenlynx/.test(g.message)); assert.deepEqual(s.lynxJoined, ['stalker-1-0']);
  g._lynxFight = null; g.enemies = [st]; for (let i = 0; i < 900; i++) assert.equal(lynxJoinTick(g, 1 / 30, kit), null, 'never twice in one fight');
  const back: any = { enemies: [st] }; lynxRestore(back, JSON.parse(JSON.stringify([came])), () => {}); assert.equal(back.enemies.length, 2, 'a reload keeps it');
  assert.deepEqual(ensureLynxJoins(migrateSave(JSON.parse(JSON.stringify(s)))), ['stalker-1-0'], 'kept through a save');
  st.dead = true; const away: any = { enemies: [st, came], message: '' }; for (let i = 0; i < 30 * (LYNX_JOIN.linger + LYNX_JOIN.fade + .5); i++) lynxJoinersTick(away, 1 / 30);
  assert.ok(!away.enemies.includes(came), 'its fight over, it leaves'); assert.equal(lynxLive(came, 'marks') + lynxLive(came, 'quills'), 0);
});

// ------------------------------------------------------------------------------------------------ Starquill
test('Starquill: every 3rd dodge strikes the nearest foe within reach for its share; nothing without the Echo', () => {
  const calls = []; const g: any = { save: { echoes: { owned: {}, equipped: [] } }, player: { x: 5, y: 5 }, enemies: [{ x: 9, y: 5, hp: 10 }, { x: 20, y: 5, hp: 10 }], artPower: () => 100, dodgeBurst: (...a) => calls.push(a) };
  for (let i = 0; i < 6; i++) lynxDodge(g, 0); assert.equal(calls.length, 0, 'not set');
  g.save.echoes.owned[STARQUILL_ECHO_ID] = true; g.save.echoes.equipped.push(STARQUILL_ECHO_ID); /* set in her notches */ for (let i = 0; i < 6; i++) lynxDodge(g, 0); assert.equal(calls.length, 2); assert.equal(calls[0][0], 9.5); assert.equal(calls[0][5].amount, Math.round(100 * STARQUILL.share));
});

// ------------------------------------------------------------------------------------------------ the art
test('the art: both views draw every act; Close View within the beast slot\'s budgets at every tier; reduced motion draws', () => {
  for (const tier of ['full', 'balanced', 'low']) { const m = lynxMesh(tier); assert.ok(m.triangles <= BEAST_SLOT.triangles[tier], `${tier} ${m.triangles}`); } assert.ok(LYNX_SKELETON.count <= BEAST_SLOT.maxBones); assert.ok(CLOSE_VIEW_BEASTS.lumenLynx);
  const w = world(), e: any = lynxIn(w), tr = createLynxTrack(); const acts = new Set();
  run(w, 60, () => { const c: any = fakeCtx(); drawLynx(c, e, 32, w.now, 0, 0, null); drawLynxGround(c, e, 32, w.now, {}); drawLynx(c, e, 32, w.now, 0, 0, { reduceMotion: true }); acts.add(e.lnxAct);
    const F = sampleLynx(tr, e, { now: w.now, x: e.x + .5, y: e.y + .5, z: 0, tier: 'balanced' }); if (F) { assert.equal(F.kind, 'lumenLynx'); assert.ok(F.alpha > 0); for (const v of F.skin) assert.ok(Number.isFinite(v)); } });
  assert.ok(acts.size >= 6, [...acts].join());
  assert.ok(lynxEngaged({ enemies: [e] }).engaged);
});

// The dragon rework (Tim, 2026-12-29: "a dragon's face ... more muscular and defined, closer to the Questing Beast"): one skinned hide
// whose bones are bound at their rest joints with their rest direction folded out, so the standing pose is the bind pose exactly (a
// vertex blended across two bones never tears); the Standard View draws every act with finite numbers only.
test('the dragon look: at rest the Close View hide is its bind pose (no tear between blended bones); every tier in budget; the Standard View draws finite paths in every act', () => {
  const tr = createLynxTrack(), e: any = { kind: 'lumenLynx', x: 7, y: 9, lnxAct: 'prowl', lnxGait: 0, lnxFaceA: 0 };
  const F = sampleLynx(tr, e, { now: 1000, x: 7, y: 9, z: 0, tier: 'full', reduce: true });
  for (const name of ['body', 'neck', 'head', 'jaw', 'frill', 'tail1', 'tail2', 'tail3', 'fan']) { const i = LYNX_SKELETON.index[name], m = F.skin.subarray(i * 12, i * 12 + 12);
    const want = [1, 0, 0, 7, 0, 1, 0, 9, 0, 0, 1, 0]; for (let k = 0; k < 12; k++) assert.ok(Math.abs(m[k] - want[k]) < 1e-4, `${name} [${k}] ${m[k]} (want ${want[k]})`); }
  for (const tier of ['full', 'balanced', 'low']) { const m = lynxMesh(tier); assert.ok(m.triangles <= BEAST_SLOT.triangles[tier] && m.triangles > BEAST_SLOT.triangles[tier] * .8, `${tier}: ${m.triangles} spends its budget on the hide`); }
  const bad = []; const rec: any = new Proxy({}, { get: (o, k) => k in o ? o[k] : typeof k === 'string' && /^(create|measure)/.test(k) ? () => ({ addColorStop() {}, width: 10 }) : (...a) => { for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) bad.push(String(k)); }, set: (o, k, v) => { o[k] = v; return true; } });
  const acts = [['prowl', { lnxGait: .7 }], ['crouch', {}], ['rake', { lnxK: .4 }], ['breath', { lnxMouth: 1 }], ['gaze', { lnxEyes: 1 }], ['roar', {}], ['quills', { lnxK: .8, lnxGlow: 1 }], ['pounce', { lnxAir: 1 }], ['dig', { lnxHide: .3 }], ['drill', { lnxDrill: .7 }], ['land', { lnxAir: 1.5, lnxK: .5 }]];
  for (const [act, o] of acts as any) for (const face of [0, Math.PI]) { const q: any = { kind: 'lumenLynx', x: 5, y: 5, hp: 1, maxHp: 1, lnxAct: act, lnxFaceA: face, ...o }; assert.ok(drawLynx(rec, q, 32, 1234, 0, 0, null)); drawLynx(rec, q, 32, 1234, 0, 0, { reduceMotion: true }); }
  assert.deepEqual(bad, [], 'no NaN or infinite coordinate');
});

// ------------------------------------------------------------------------------------------------ power: a duel, early to endgame
// As tests/sidelong.test.ts duels a world beast (its row's vitals, the region's scaling, full-build health: BEAST_THREAT `hit` / `strike`): a
// Wayfarer walks at it and swings her weapon alone, never dodging, healed each frame; we record its fall's time and its biggest blows.
// TURTLE: the Mountain Turtle in this same duel (average build), measured 2026-12-29; BAILIFFS: tests/hitchcrown.test.ts's.
const BAILIFFS = { 20: 27, 110: 26, 460: 38, 900: 47 }, TURTLE = { 20: 86, 110: 87, 460: 99, 900: 110 };
const STAGE = { 20: [10, 12, 10, 400], 110: [25, 30, 30, 3255], 460: [60, 69, 69, 39652], 900: [100, 109, 100, 39652] };
function wayfarer(points, [d, v]) { const [level, power, arm, aperture] = STAGE[points], s: any = freshSave(); s.seed = `LNX-DUEL-${points}`; s.level = level; s.perception.aperture = aperture;
  const D = Math.round(points * d), V = Math.round(points * v), R = points - D - V; s.stats = { Might: 1, Finesse: 1, Focus: 1 + D, Vigor: 1 + V, Resolve: 1 + R };
  s.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', property: 'steady', power, basePower: power, upgradeRank: 0, affixes: [] }; s.equipment.armor = { ...s.equipment.armor, power: arm }; s.maxHp = s.hp = characterStats(s).maxHp; return s; }
function duel(points, ring, build, max = 200) {
  const s = wayfarer(points, build), g: any = new Game(s, 0); g.paused = false; s.session.paused = false;
  for (let dy = 0; dy < 40; dy++) { g.rx = ring; g.ry = dy; g.loadArea('overworld', false); if (!g.map.settlement && !g.map.hamlet && !g.map.farDomain) break; }
  for (const t of g.map.tiles) { t.blocked = false; t.environment = false; t.structure = null; t.elev = 0; t.kind = 'yardGrass'; t.pit = false; t.water = false; t.hazard = false; }
  g.map.objects = []; g.enemies = []; g.projectiles = []; g.stalkerBarred = () => false; const p = g.player; p.x = 15; p.y = 16;
  const c: any = createCombatant(LYNX_KIND, 15, 11, true, []); c.id = 'world-beast:lumenLynx:0'; tuneWorldBeast(c, s, LYNX_ID, characterStats(s)); regionalScale(c, regionalThreat(g.rx, g.ry));
  const r = beastThreatReference(statPointTotal(s)); c.maxHp = c.hp = Math.round(c.maxHp * r.hit / r.strike); c.aggro = true; g.enemies.push(c);
  let now = 1000, t = 0; const maxHp = s.maxHp, dt = 1 / 30, ph = g.packHurt.bind(g), blow: any = {};
  g.packHurt = (src, a, o, n) => { const before = p.hp, res = ph(src, a, o, n), lost = Math.max(0, before - p.hp); if (lost > 0) blow[o?.source] = Math.max(blow[o?.source] || 0, lost / maxHp); return res; };
  for (; t < max && !c.dead && c.hp > 0; t += dt) { now += 1000 * dt; p.hp = 1e9; p.stunnedUntil = 0; const dx = c.x - p.x, dy = c.y - p.y, d = Math.hypot(dx, dy) || 1; s.lastAim = { x: dx / d, y: dy / d };
    p.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    g.update(dt, { state: d > 1.4 && !p.heldFirm ? { x: dx / d, y: dy / d } : { x: 0, y: 0 }, consume: (k) => k === 'attack', held: () => false, reset() {} }, now); g.enemies = g.enemies.filter((e) => e === c); /* its kin may come into its fight (the Joka, Gnashmane): this duel measures it alone */ s.rot = 0; p.x = Math.max(3, Math.min(28, p.x)); p.y = Math.max(3, Math.min(28, p.y)); }
  return { t, dead: c.dead || c.hp <= 0, blow, paid: !!s.echoes.owned[LYNX_ID] };
}
for (const [points, ring, stage] of [[20, 12, 'early'], [110, 60, 'mid'], [460, 150, 'late'], [900, 190, 'endgame']] as any) {
  test(`power, ${stage} (statPoints ${points}, ring ${ring}): a strong build fells it in 20 to 60 s; the average takes longer than the Bailiffs and no longer than the Mountain Turtle; its big hits take 30 to 70%; its chip less`, { timeout: 300000 }, () => {
    const S = duel(points, ring, [.7, .3]), A = duel(points, ring, [.5, .25]); const fmt = (R) => Object.entries(R.blow).map(([k, v]: any) => `${k} ${(v * 100).toFixed(0)}%`).join(', ');
    console.log(`  lumenLynx ${stage} ${points}/${ring}: strong ${S.t.toFixed(1)} s (${fmt(S)}), average ${A.t.toFixed(1)} s; the Bailiffs ${BAILIFFS[points]} s, the Turtle ${TURTLE[points]} s`);
    assert.ok(S.dead && A.dead && S.paid, 'it falls and pays its Echo'); assert.ok(S.t >= 20 && S.t <= 60, `strong ${S.t.toFixed(1)} s`); assert.ok(A.t > BAILIFFS[points] && A.t <= TURTLE[points], `average ${A.t.toFixed(1)} s`);
    for (const R of [S, A]) for (const [k, v] of Object.entries(R.blow) as any) { assert.ok(v < .7, `${k} never one-shots (${(v * 100).toFixed(0)}%)`); if (LYNX_ATTACKS[k]?.big) assert.ok(v >= .3, `${k} is a big hit (${(v * 100).toFixed(0)}%)`); else assert.ok(v < .45, `${k} chips (${(v * 100).toFixed(0)}%)`); }
  });
}
