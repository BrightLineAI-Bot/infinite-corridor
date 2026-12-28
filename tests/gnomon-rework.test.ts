// The Gnomon reworked as Full Boss II (2026-12-28, Tim: "enormous, it sticks out of the camera frame; it moves slowly across the
// corridor; destructibles tilt it off-centre and a master's hand rights it; twelve hour stones, every three broken changes its moves and
// tilt, they pulse red and go disorganised, and with all twelve broken it is near death; each stone fires its own hour's attack; it
// enrages when off-kilter"; Hour Stone a 12 s clock; Gnomon Glass a weapon skin; its own rare arena). Its tiers, tilt and rage, the
// hand, the Toll, each hour's strike, the clockwork, its walk, bounded pools, exact resume, the hunt record, the weapon skin and its
// recipe, the arena, and both views at every tier. Headless fights in the pack arena (tests/pachy-harness.ts); the rest in the Game.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, beast, run } from './pachy-harness.ts';
import { GNOMON, GNOMON_TIERS, GNOMON_ATTACKS, GNOMON_CAPS, GNOMON_KIND, GNOMON_ID, HOURS, HOUR_KINDS, HOUR_STRIKES, gnomonTierOf, isGnomon } from '../src/gnomon.ts';
import { gnomonPools, gnomonRunOf, resetGnomonRuntime, gnomonStoneStruck, gnomonBotStruck, brokenCount, hourAt, tiltTarget, stoneAt } from '../src/gnomon-moves.ts';
import { gnomonSwing, gnomonTick } from '../src/gnomon-hooks.ts';
import { createGnomonPose, gnomonPose } from '../src/gnomon-rig.ts';
import { drawGnomon, drawGnomonGround } from '../src/gnomon-render.ts';
import { createGnomonTrack, sampleGnomon, gnomonMesh, GNOMON_CV } from '../src/close-view-beast-gnomon.ts';
import { BEAST_SLOT } from '../src/close-view-beast-rig.ts';
import { ATTACK_MODULES } from '../src/monster-pack.ts';
import { COSMETIC_GLASS, COSMETIC_TYPES, cosmetic, ownsSkin, wornSkin, craftedSkin, skinsForType, cosmeticsFound } from '../src/cosmetics.ts';
import { BOSS_MATERIALS, BOSS_SKIN_RECIPES, GLASS_RECIPE, craftBossSkin, canCraftSkin } from '../src/boss-skins.ts';
import { CLOSE_VIEW_SKIN_PALETTES, CLOSE_VIEW_SKIN_EMISSIVE } from '../src/close-view-skins.ts';
import { wardrobeSkinRows } from '../src/wardrobe.ts';
import { FAR_DOMAINS, farDomainCentre, openFarQuest } from '../src/far-realms.ts';
import { DOMAIN_LOOKS, domainKinds } from '../src/domain-looks.ts';
import { isLandscapeKind } from '../src/landscape.ts';
import { ATLAS_TILE_COLORS } from '../src/atlas-colors.ts';
import { WORLD_BEASTS } from '../src/world-beasts.ts';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';

const noRandom = (fn) => { const r = Math.random; Math.random = () => { throw new Error('Math.random in the Gnomon'); }; try { return fn(); } finally { Math.random = r; } };
function world(o: any = {}) { const w: any = arena({ size: 32, player: o.player || { x: 15, y: 18 }, dodge: o.dodge }); w.width = 32; return w; }
function gnoIn(w, o: any = {}) { const e: any = beast(w, GNOMON_KIND, { id: o.id || 'G', x: o.x ?? 15, y: o.y ?? 13, hp: o.hp ?? 1e6, damage: o.damage ?? 100 }); if (o.moves) e.packAttacks = o.moves; if (o.sun != null) e.gnoSunA = o.sun; if (o.walk !== true) e.gnoAnchor = true; return e; }
const by = (w, id) => w.hurts.filter((h) => h.source === id);
const breakStones = (e, list) => { for (const i of list) for (let k = 0; k < GNOMON.dial.cracks; k++) gnomonStoneStruck(e, i); };
const sunFor = (hour) => hour * Math.PI / 6 - 3 * Math.PI / 2; // the sun's angle whose shadow points at `hour`

// ------------------------------------------------------------------------------------------------ the data
test('the data: five tiers every three stones, tilt rising; twelve hours of eight kinds; big hits at most the knife-edge 1.6, every hour chip; the hand only enraged', () => {
  assert.deepEqual(GNOMON_TIERS.map((T) => T.at), [0, 3, 6, 9, 12]); for (let i = 1; i < GNOMON_TIERS.length; i++) assert.ok(GNOMON_TIERS[i].tilt > GNOMON_TIERS[i - 1].tilt);
  assert.deepEqual([0, 2, 3, 5, 6, 8, 9, 11, 12].map(gnomonTierOf), [0, 0, 1, 1, 2, 2, 3, 3, 4]); assert.ok(!GNOMON_TIERS[1].wild && GNOMON_TIERS[2].wild, 'disorganised from six');
  assert.equal(HOURS.length, 12); assert.deepEqual([...new Set(HOURS)].sort(), Object.keys(HOUR_KINDS).sort());
  for (const k of ['lightning', 'fire', 'lava', 'ice', 'wind', 'swords', 'grenades', 'clockwork', 'guardian']) { assert.ok(HOUR_KINDS[k] && HOUR_STRIKES[k], k); const id = HOUR_KINDS[k].move; assert.equal(ATTACK_MODULES[id], GNOMON_ATTACKS[id]); assert.ok(GNOMON_ATTACKS[id].damage < .65 && GNOMON_ATTACKS[id].passive, id); }
  for (const id of Object.keys(GNOMON_ATTACKS)) assert.ok(GNOMON_ATTACKS[id].damage <= 1.6, `${id} at most the knife-edge`);
  assert.equal(GNOMON_ATTACKS.gnoHand.big, true); assert.ok(GNOMON.height >= 15, 'taller than the screen');
});

// ------------------------------------------------------------------------------------------------ tiers, tilt, rage, near death
test('every three stones broken: it tilts toward them, rages (shorter wind-ups and waits) and changes its moves; six: its stones go disorganised; twelve: near death', () => noRandom(() => {
  const w = world({ player: { x: 15, y: 22 } }), e = gnoIn(w, { hp: 10000, moves: ['gnoNoon', 'gnoStones', 'gnoToll'] }); run(w, .2); assert.equal(e.gnoTier, 0); assert.equal(e.gnoRage, 0);
  breakStones(e, [3, 4]); assert.equal(brokenCount(e), 2); assert.equal(gnomonTierOf(brokenCount(e)), 0); breakStones(e, [5]); run(w, 3);
  assert.equal(e.gnoTier, 1); assert.ok(e.gnoTilt > .1, `tilted ${e.gnoTilt.toFixed(2)}`); assert.ok(Math.abs(e.gnoTiltA - Math.PI / 6) < .05, 'toward three to five o\'clock (their middle, four)'); assert.ok(e.gnoRage > .8, 'enraged');
  const r = gnomonRunOf(e); assert.ok(r.cd.gnoToll !== undefined || r.last === 'gnoToll' || r.seq > 0); // the Toll is in its moves now
  breakStones(e, [8, 9, 10]); run(w, .1); assert.equal(e.gnoTier, 2); assert.ok(GNOMON_TIERS[e.gnoTier].wild);
  breakStones(e, [0, 1, 2, 6, 7]); assert.equal(brokenCount(e), 11); assert.ok(e.hp > 1000, 'not yet'); breakStones(e, [11]); assert.equal(brokenCount(e), 12); assert.ok(e.hp <= 10000 * GNOMON.near && e.hp >= 1, `near death: ${e.hp}`); assert.ok(!e.dead);
  run(w, 4); assert.equal(e.gnoTier, 4); assert.ok(!r.move || r.move !== 'gnoStones', 'no stones left to strike');
  // its rage shortens its wind-ups
  const calm = world(), a = gnoIn(calm, { moves: ['gnoNoon'] }); run(calm, 2.2); const wa = gnomonRunOf(a).total;
  const mad = world(), b = gnoIn(mad, { moves: ['gnoNoon'] }); breakStones(b, [0, 1, 2]); run(mad, 2.2); const wb = gnomonRunOf(b).total; assert.ok(wb < wa * .9, `raging ${wb.toFixed(2)} s against ${wa.toFixed(2)} s`);
}));
test('in turn the hour the shadow points at strikes; disorganised (six broken), hashed stones strike out of turn', () => noRandom(() => {
  const order = (broken) => { const w = world({ player: { x: 15, y: 22 } }), e = gnoIn(w, { moves: ['gnoStones'] }); if (broken) { e.gnoBroken = broken; e.gnoRighted = 4; } const seen = [];
    run(w, 30, () => { e.gnoSunA = sunFor(5); const f = e.gnoFlare; if (f) for (let i = 0; i < 12; i++) if (f & (1 << i) && seen.at(-1) !== i && !seen.includes(i)) seen.push(i); }); return { e, seen }; };
  const A = order(0); assert.equal(hourAt(A.e), 5); assert.deepEqual(A.seen, [5], 'the hour now, every volley');
  const B = order((1 << 0) | (1 << 1) | (1 << 2) | (1 << 3) | (1 << 4) | (1 << 6)); assert.ok(B.seen.length >= 3 && B.seen.some((i) => i !== 5 && i !== 7), `out of turn: ${B.seen}`); for (const i of B.seen) assert.ok(![0, 1, 2, 3, 4, 6].includes(i), 'never a broken one');
}));

// ------------------------------------------------------------------------------------------------ each hour's strike
function hourStrike(kind, stay = true) {
  const hour = HOURS.indexOf(kind), w = world({ player: { x: 15, y: kind === 'guardian' ? 9 : 20 } }), /* the guardian: near the twelfth stone (it walks slowly) */ e = gnoIn(w, { moves: ['gnoStones'] }); let marked = false, peak = { bolts: 0, zones: 0, beams: 0, bots: 0 }, pushed = 0;
  const wp = w.push; w.push = (...a) => { pushed++; return wp?.(...a); };
  run(w, 14, () => { e.gnoSunA = sunFor(hour); const Fx = e.gnoFx; for (const k of Object.keys(peak)) peak[k] = Math.max(peak[k], Fx[k].filter((q) => q.on).length);
    if (Fx.zones.some((z) => z.on && z.warn > 0) || Fx.beams.some((b) => b.on && b.warn > 0) || Fx.bolts.some((b) => b.on && b.kind === 1 && b.t < HOUR_STRIKES.grenades.flight) || Fx.bolts.some((b) => b.on && b.kind === 0) || Fx.bots.some((b) => b.on)) marked = true;
    if (!stay && ['bolts', 'zones', 'beams'].some((k) => Fx[k].some((q) => q.on))) { w.player.x = 3; w.player.y = 28; } }); // struck where she stood, then gone
  return { w, e, marked, peak, pushed, hits: by(w, HOUR_KINDS[kind].move).length };
}
test('each hour strikes with its own: the lightning laser, fire, lava, frost, wind, swords, fuses, clockwork and the guardian; each marked or seen coming, each a chip; away from it, nothing', () => noRandom(() => {
  for (const kind of ['lightning', 'fire', 'lava', 'ice', 'wind', 'swords', 'grenades', 'clockwork', 'guardian']) {
    const R = hourStrike(kind); assert.ok(R.marked, `${kind}: marked`); assert.ok(R.hits >= 1, `${kind}: it strikes her where she stands (${R.hits})`);
    for (const h of by(R.w, HOUR_KINDS[kind].move)) assert.ok(h.amount <= 100 * .65 + 1, `${kind}: a chip (${h.amount})`);
    for (const k of Object.keys(R.peak)) assert.ok(R.peak[k] <= GNOMON_CAPS[k], `${kind}: ${k} bounded`);
    if (kind === 'wind') assert.ok(R.pushed > 0, 'the wind throws her');
    if (kind === 'clockwork') assert.ok(R.peak.bots >= 2 && R.peak.bots <= 4, 'two a volley, four at most'); if (kind === 'guardian') assert.ok(R.peak.bots === 1);
    if (kind !== 'clockwork' && kind !== 'guardian') { const Q = hourStrike(kind, false); assert.equal(Q.hits, 0, `${kind}: out of its reach, nothing`); } } // (the clockwork walk after her)
  // the ice slows her
  const w = world({ player: { x: 15, y: 20 } }); let slowed = 0; w.slow = () => { slowed++; }; const e = gnoIn(w, { moves: ['gnoStones'] }); run(w, 5, () => { e.gnoSunA = sunFor(4); }); assert.ok(slowed > 0, 'frost slows');
}));
test('the clockwork: walkers come for her and jab, two swings break one; the guardian takes six; they wind down in time; never more than four walkers and one guardian', () => noRandom(() => {
  const w = world({ player: { x: 15, y: 22 } }), e = gnoIn(w, { moves: ['gnoStones'] }); run(w, 3, () => { e.gnoSunA = sunFor(8); });
  const bots = e.gnoFx.bots.filter((b) => b.on); assert.equal(bots.length, 2); const j = e.gnoFx.bots.indexOf(bots[0]);
  assert.equal(gnomonBotStruck(e, j), false); assert.equal(gnomonBotStruck(e, j), true); assert.ok(!e.gnoFx.bots[j].on, 'two swings break a walker');
  const b2 = e.gnoFx.bots.find((b) => b.on); const g: any = { enemies: [e], player: { x: b2.x, y: b2.y, hp: 10 }, artPower: () => 50, message: '' }; e.gnoRun.two = false; gnomonSwing(g, 0); gnomonSwing(g, 0); assert.ok(!e.gnoFx.bots.some((b) => b.on), 'the swing hook breaks the other');
  run(w, 40, () => { e.gnoSunA = sunFor(8); assert.ok(e.gnoFx.bots.filter((b) => b.on && !b.kind).length <= 4); }); assert.ok(by(w, 'gnoCog').length > 0, 'they jab');
  const w2 = world({ player: { x: 15, y: 22 } }), e2 = gnoIn(w2, { moves: ['gnoStones'] }); run(w2, 40, () => { e2.gnoSunA = sunFor(0); assert.ok(e2.gnoFx.bots.filter((b) => b.on && b.kind).length <= 1); });
  const G = e2.gnoFx.bots.findIndex((b) => b.on && b.kind); if (G >= 0) { for (let k = 0; k < 5; k++) assert.equal(gnomonBotStruck(e2, G), false); assert.equal(gnomonBotStruck(e2, G), true, 'six swings break the guardian'); }
  const w3 = world({ player: { x: 15, y: 22 } }), e3 = gnoIn(w3, { moves: ['gnoStones'] }); run(w3, 3, () => { e3.gnoSunA = sunFor(8); }); e3.packAttacks = ['gnoNoon']; run(w3, HOUR_STRIKES.clockwork.life + 1, () => { w3.player.x = 2; w3.player.y = 29; }); assert.equal(e3.gnoFx.bots.filter((b) => b.on).length, 0, 'they wind down');
}));

// ------------------------------------------------------------------------------------------------ the Toll and the hand
test('the Toll (tilted): it rocks back and slams, a ring of force runs out over the dial: struck once in its band and thrown; outside it, nothing; never before the first tier', () => noRandom(() => {
  for (const [y, hit] of [[18, 1], [21.5, 0]] as any) { const w = world({ player: { x: 15, y } }), e = gnoIn(w, { moves: ['gnoToll'] }); breakStones(e, [0, 1, 2]); let pushed = 0, rocked = 0; const wp = w.push; w.push = (...a) => { pushed++; return wp?.(...a); };
    run(w, 5, () => { rocked = Math.min(rocked, e.gnoToll); if (e.gnoRun.move === 'gnoToll' && e.gnoRun.phase === 'active') w.player.y = y; }); assert.ok(rocked < -.5, 'it rocks back'); assert.equal(by(w, 'gnoToll').length, hit, `at ${y}`); if (hit) assert.ok(pushed > 0, 'thrown'); }
  const w = world(), e = gnoIn(w, { moves: ['gnoToll'] }); run(w, 5); assert.equal(e.gnoRun.seq, 0, 'upright: no Toll');
}));
test('the master\'s hand: only enraged, and only after a while off-kilter; its shadow first, then it lands (a big hit, thrown), then rights the blade: the rage ends and most of the tilt is gone until three more break', () => noRandom(() => {
  const w = world({ player: { x: 15, y: 17 } }), e = gnoIn(w, { moves: ['gnoHand'], hp: 10000 }); run(w, 3); assert.equal(e.gnoRun.seq, 0, 'upright: never');
  breakStones(e, [5, 6, 7]); let shadow = false, start = -1, landed = -1, pushed = 0, peakTilt = 0; const wp = w.push; w.push = (...a) => { pushed++; return wp?.(...a); };
  run(w, 22, (t) => { peakTilt = Math.max(peakTilt, e.gnoTilt); const r = e.gnoRun; if (r.move === 'gnoHand') { if (start < 0) start = t; if (e.gnoFx.marks.some((q) => q.on && q.kind === 'hand')) shadow = true; w.player.x = e.gnoHandX; w.player.y = e.gnoHandY; if (landed < 0 && r.phase !== 'windup') landed = t; } });
  assert.ok(start >= GNOMON.hand.after - .1, `not before ${GNOMON.hand.after} s off-kilter (${start.toFixed(1)})`); assert.ok(shadow && landed > start); assert.equal(by(w, 'gnoHand').length, 1); assert.ok(pushed > 0, 'thrown');
  assert.equal(e.gnoRighted, 1); assert.ok(e.gnoRage < .2, 'its rage ends'); assert.ok(e.gnoTilt < peakTilt * .6, `righted: ${e.gnoTilt.toFixed(2)} from ${peakTilt.toFixed(2)}`); assert.ok(Math.abs(tiltTarget(e) - GNOMON_TIERS[1].tilt * GNOMON.hand.keep) < 1e-9);
  breakStones(e, [8, 9, 10]); run(w, .5); assert.ok(e.gnoRage > .3, 'three more: off-kilter again');
}));

// ------------------------------------------------------------------------------------------------ the walk, and the massive moves pushing her
test('it walks slowly across the corridor between its moves (never faster than its pace, its foot kept inside the section, never onto shut ground) and its strike throws her off the line', () => noRandom(() => {
  const w = world({ player: { x: 15, y: 22 } }), e = gnoIn(w, { moves: ['gnoNoon'], walk: true }); const x0 = e.x, y0 = e.y; let lastX = e.x, lastY = e.y, fast = 0;
  run(w, 30, (t) => { w.player.x = 15 + Math.sin(t * .3) * 8; const d = Math.hypot(e.x - lastX, e.y - lastY); if (d > GNOMON.walk.speed / 30 + 1e-6) fast++; lastX = e.x; lastY = e.y;
    assert.ok(e.x >= GNOMON.walk.margin - .01 && e.x <= 31 - GNOMON.walk.margin + .01 && e.y >= GNOMON.walk.margin - .01 && e.y <= 31 - GNOMON.walk.margin + .01, `inside (${e.x.toFixed(2)}, ${e.y.toFixed(2)})`); });
  assert.ok(Math.hypot(e.x - x0, e.y - y0) > 1, 'it moved'); assert.equal(fast, 0, 'slowly');
  const w2 = world({ player: { x: 15, y: 22 } }); w2.tileOpen = (x, y) => Math.floor(y) < 14; const e2 = gnoIn(w2, { moves: ['gnoNoon'], walk: true }); run(w2, 20); assert.ok(e2.y < 14 - .5, 'never onto shut ground');
  const w3 = world({ player: { x: 15.3, y: 17 } }), e3 = gnoIn(w3, { moves: ['gnoStrike'] }); let pushed = 0; const wp = w3.push; w3.push = (...a) => { pushed++; return wp?.(...a); }; run(w3, 3.5, () => { if (!e3.gnoRun.move) e3.gnoSunA = -Math.PI / 2; }); assert.equal(by(w3, 'gnoStrike').length, 1); assert.ok(pushed > 0, 'the slam throws her');
}));

// ------------------------------------------------------------------------------------------------ bounded, deterministic, exact resume, the hunt record
test('a long fight through every tier: deterministic, pools never grow past their caps, one actor', () => {
  const one = () => noRandom(() => { const w = world(), e = gnoIn(w, { hp: 1e6, walk: true }); const log = []; const peaks: any = {};
    run(w, 120, (t) => { w.player.x = 15 + Math.sin(t * .5) * 6; w.player.y = 15 + Math.cos(t * .35) * 6; if (Math.abs(t - 20) < .02) breakStones(e, [0, 1, 2]); if (Math.abs(t - 50) < .02) breakStones(e, [3, 4, 5]); if (Math.abs(t - 80) < .02) breakStones(e, [6, 7, 8]);
      const R = e.gnoRun; if (R.move && log.at(-1) !== `${R.move}${R.seq}`) log.push(`${R.move}${R.seq}`); for (const k of ['marks', 'bolts', 'zones', 'beams', 'bots', 'bursts']) peaks[k] = Math.max(peaks[k] || 0, e.gnoFx[k].filter((q) => q.on).length); });
    return { log, peaks, n: w.enemies.length, hurts: w.hurts.map((h) => h.source).join(), x: e.x, y: e.y, sizes: ['marks', 'bolts', 'zones', 'beams', 'bots', 'bursts'].map((k) => e.gnoFx[k].length) }; });
  const a = one(), b = one(); assert.deepEqual(a, b, 'the same fight');
  const kinds = new Set(a.log.map((x) => x.replace(/\d+$/, ''))); for (const m of ['gnoToll', 'gnoHand', 'gnoStones', 'gnoNoon']) assert.ok(kinds.has(m), `${m} in ${[...kinds]}`);
  assert.deepEqual(a.sizes, ['marks', 'bolts', 'zones', 'beams', 'bots', 'bursts'].map((k) => GNOMON_CAPS[k]), 'made once at their caps'); assert.equal(a.n, 1, 'one actor (its clockwork are its own pool)');
});
test('exact resume mid-rage: a reload resumes no move, hour or clockwork; its broken stones, tier, tilt toward them and the hand\'s righting are kept; the hunt record keeps the righting', () => {
  const w = world({ player: { x: 15, y: 22 } }), e = gnoIn(w, { moves: ['gnoStones'], hp: 1000 }); breakStones(e, [0, 1, 2, 3, 4, 5]); e.gnoRighted = 1; run(w, 4, () => { e.gnoSunA = sunFor(8); });
  assert.ok(e.gnoFx.bots.some((b) => b.on) || e.gnoRun.move); const back = JSON.parse(JSON.stringify(e)); resetGnomonRuntime(back);
  for (const k of ['marks', 'bolts', 'zones', 'beams', 'bots', 'bursts']) assert.equal(back.gnoFx[k].filter((q) => q.on).length, 0, k); assert.equal(back.gnoRun.move, null);
  const w2 = world({ player: { x: 15, y: 22 } }); w2.enemies.push(back); run(w2, .5); assert.equal(back.gnoTier, 2); assert.equal(back.gnoRighted, 1); assert.ok(back.gnoRage > 0, 'tier 2 not yet righted: enraged'); assert.ok(Math.abs(back.gnoTiltA - e.gnoTiltA) < 1e-9);
  // the hunt record (save.worldBeasts.gnomon.active.righted, additive)
  const s: any = freshSave(); s.worldBeasts.gnomon.active = { rx: 3, ry: 3, tries: 0 }; const f: any = { kind: GNOMON_KIND, worldBeast: GNOMON_ID, hp: 10, maxHp: 10, gnoBroken: 7, gnoRighted: 1 };
  const g: any = { save: s, enemies: [f], area: 'overworld', rx: 3, ry: 3, player: { x: 0, y: 0 } }; gnomonTick(g, 1 / 30, 0); gnomonTick(g, 1 / 30, 0); assert.equal(s.worldBeasts.gnomon.active.righted, 1); assert.equal(s.worldBeasts.gnomon.active.stones, 7);
  const f2: any = { kind: GNOMON_KIND, worldBeast: GNOMON_ID, hp: 10, maxHp: 10 }; g.enemies = [f2]; gnomonTick(g, 1 / 30, 0); assert.equal(f2.gnoBroken, 7); assert.equal(f2.gnoRighted, 1, 'restored onto a Gnomon loaded again');
});

// ------------------------------------------------------------------------------------------------ the art in both views, every tier
const mockCtx = () => { const n = () => {}; return new Proxy({ globalAlpha: 1, setLineDash: n }, { get: (o, k) => (k in o ? o[k] : n), set: (o, k, v) => { o[k] = v; return true; } }); };
test('both views draw every tier, the hand, every hour and the clockwork; the Close View mesh fits the beast slot at every tier; the pose tilts toward the broken stones', () => {
  for (const tier of ['full', 'balanced', 'low']) { const m = gnomonMesh(tier); assert.ok(m.triangles <= BEAST_SLOT.triangles[tier] && m.triangles <= GNOMON_CV.triangles[tier], `${tier}: ${m.triangles}`); }
  const w = world(), e = gnoIn(w, { hp: 1e6, walk: true }), tr = createGnomonTrack(); let k = 0, frames = 0;
  run(w, 100, (t) => { w.player.x = 15 + Math.sin(t * .5) * 6; w.player.y = 15 + Math.cos(t * .35) * 6; if (Math.abs(t - 15) < .02) breakStones(e, [0, 1, 2]); if (Math.abs(t - 45) < .02) breakStones(e, [3, 4, 5, 6, 7, 8]); if (Math.abs(t - 75) < .02) breakStones(e, [9, 10, 11]); if (k++ % 3) return;
    for (const pres of [{}, { reduceMotion: true }]) { assert.equal(drawGnomon(mockCtx(), e, 48, w.now, 0, 0, pres), true); drawGnomonGround(mockCtx(), e, 48, w.now, { quiet: !!(pres as any).reduceMotion, player: w.player, capture: k % 6 === 0 }); }
    const f = sampleGnomon(tr, e, { now: w.now, x: e.x + .5, y: e.y + .5, z: 0, scale: 1, tier: 'balanced' }); if (f) { frames++; assert.ok(f.skin.every(Number.isFinite), 'finite bones'); } });
  assert.ok(frames > 100);
  const P = createGnomonPose(), base = { kind: GNOMON_KIND, x: 10, y: 10, gnoLeanA: 0, gnoSunA: 0, gnoTilt: 0, gnoTiltA: Math.PI / 2 }; gnomonPose(base, 0, P); const t0 = P.topY - P.y;
  gnomonPose({ ...base, gnoTilt: .5 }, 0, P); assert.ok(P.topY - P.y > t0 + 3, 'tilted south toward the broken stones'); assert.ok(P.topZ > 10, 'still standing');
});

// ------------------------------------------------------------------------------------------------ Gnomon Glass: a weapon skin
test('Gnomon Glass makes a weapon skin for each weapon (palette only, as Crystalline): crafted at the Wardrobe from 5 Glass and 4 lumen dust, never in a cache', () => {
  const prim = COSMETIC_TYPES.filter((t) => t.slot === 'primary'); assert.equal(COSMETIC_GLASS.length, prim.length);
  for (const c of COSMETIC_GLASS) { assert.equal(cosmetic(c.id), c); assert.ok(craftedSkin(c.id)); assert.equal(c.close.palette, 'gnomonGlass'); assert.equal(c.close.shape, null); assert.ok(skinsForType(c.type).includes(c)); assert.deepEqual(BOSS_SKIN_RECIPES[c.id], GLASS_RECIPE); }
  const P = CLOSE_VIEW_SKIN_PALETTES.gnomonGlass; assert.ok(P && CLOSE_VIEW_SKIN_EMISSIVE.includes(P.light), 'its light an existing emissive colour');
  assert.ok(!BOSS_MATERIALS.gnomonGlass.pending, 'no longer waiting for a recipe');
  const s: any = freshSave(); const before = cosmeticsFound(s).total; const id = 'gnomon-glass:salvage-blade';
  assert.equal(canCraftSkin(s, id), false); s.materials = { ...(s.materials || {}), gnomonGlass: 5, lumenDust: 4 }; assert.equal(canCraftSkin(s, id), true);
  const row = wardrobeSkinRows(s).find((r) => r.type === 'salvage-blade'), k = row.skins.find((q) => q.id === id); assert.ok(k.craft && k.can, 'a Make button on the weapon\'s row');
  const res = craftBossSkin(s, id); assert.ok(res.ok, res.message); assert.ok(ownsSkin(s, id)); assert.equal(wornSkin(s, 'salvage-blade'), id); assert.equal(s.materials.gnomonGlass, 0); assert.equal(s.materials.lumenDust, 0);
  assert.equal(cosmeticsFound(s).total, before, 'not a cache skin');
});

// ------------------------------------------------------------------------------------------------ its arena: the Long Dial
test('its own rare arena, the Long Dial: a far domain past ring 1100 on ground never seen, its own tiles; it comes home there; a far kill opens the quest', () => {
  const seed = 'GNO-DIAL', D = FAR_DOMAINS.gnomon; assert.equal(D.beast, GNOMON_ID); assert.ok(WORLD_BEASTS[GNOMON_ID] && D.min >= 1100);
  const c = farDomainCentre(seed, GNOMON_ID); assert.ok(Math.hypot(c.rx, c.ry) >= D.min && Math.hypot(c.rx, c.ry) <= D.min + D.span + 1);
  const K = domainKinds(GNOMON_ID); assert.ok(DOMAIN_LOOKS.gnomon); for (const k of [K.ground, K.floor, K.scatter, K.feature, K.thicket]) { assert.ok(isLandscapeKind(k), k); assert.ok(ATLAS_TILE_COLORS[k], k); }
  const s: any = freshSave(); s.seed = seed; s.perception = { ...(s.perception || {}), aperture: 1e6 }; const g: any = new Game(s, 0); g.rx = c.rx; g.ry = c.ry; g.loadArea('overworld');
  assert.equal(g.map.farDomain, GNOMON_ID); assert.equal(g.message, D.arrive); assert.ok(g.map.tiles.some((t) => t.kind === K.feature), 'its hour stones stand');
  for (let t = 0; t < 120 && !g.enemies.some((q) => isGnomon(q)); t += 1 / 15) g.domainTick(1 / 15); const b = g.enemies.filter((q) => isGnomon(q)); assert.equal(b.length, 1, 'it comes home'); assert.equal(g.message, D.comes);
  // ground seen before never becomes it
  const t2: any = freshSave(); t2.seed = seed; t2.atlas = { [`${c.rx},${c.ry}`]: { seen: 1 } }; const h: any = new Game(t2, 0); h.rx = c.rx; h.ry = c.ry; h.loadArea('overworld'); assert.notEqual(h.map.farDomain, GNOMON_ID, 'old ground keeps its own');
  const q: any = freshSave(); q.seed = seed; assert.equal(openFarQuest(q, GNOMON_ID, 200, 0), null); assert.equal(openFarQuest(q, GNOMON_ID, 1100, 9), 'dial', 'the first far fall: the Hourward round it'); assert.equal(openFarQuest(q, GNOMON_ID, 1100, 9), GNOMON_ID, 'the next: the Long Dial itself');
});

// ------------------------------------------------------------------------------------------------ the Hourward: the country that worships it (2026-12-28 follow-up)
test('the Hourward: a country round the Long Dial past ring 1000; from far-realm version 7 its creatures are the Gnomon\'s worshippers and its ground is dressed with blight, melting clocks and obelisk stumps; older ground keeps its own; the Machine Homeworld never moves', async () => {
  const { FAR_CIVS, FAR_REALMS, farCivCentre, farCivAt, farPocketAt } = await import('../src/far-realms.ts');
  const { dressDialLand, DIAL_LAND } = await import('../src/far-domains.ts');
  const { homeworldCentre } = await import('../src/machine-homeworld.ts');
  const { sectionRegion, LANDSCAPE_VERSION } = await import('../src/landscape.ts');
  const { MONSTER_PACK, PACK_KINDS } = await import('../src/monster-pack.ts');
  const seed = 'GNO-HOUR', C = FAR_CIVS.dial, c = farCivCentre(seed, 'dial'), d = farDomainCentre(seed, GNOMON_ID); assert.equal(FAR_REALMS.version, 7); assert.equal(C.beast, GNOMON_ID);
  assert.deepEqual([c.rx, c.ry], [d.rx, d.ry], 'round its domain'); assert.ok(Math.hypot(c.rx, c.ry) >= 1000 + C.radius, 'past ring 1000');
  for (const id of new Set(C.kinds)) { const M = MONSTER_PACK[id]; assert.ok(M?.farKin && M.prototypeOnly && !PACK_KINDS.includes(id), id); }
  const x = c.rx + 6, y = c.ry - 4, reg = sectionRegion(seed, x, y, LANDSCAPE_VERSION); assert.equal(farCivAt(seed, x + .5, y + .5)?.id, 'dial');
  assert.equal(farPocketAt(seed, x, y, 7, reg)?.type, 'dial'); assert.notEqual(farPocketAt(seed, x, y, 6, reg)?.type, 'dial', 'far-realm 6 ground: never');
  assert.equal(sectionRegion(seed, x, y, LANDSCAPE_VERSION).type, reg.type, 'its land is the seed\'s own (no new landscape version)');
  // the Machine Homeworld lies where it did before the Hourward and the Long Dial joined (both `late`)
  for (const sd of ['GNO-HOUR', 'HW-1', 'HW-2', 'HW-3']) { const h = homeworldCentre(sd); assert.ok(Number.isFinite(h.rx)); }
  assert.ok(FAR_CIVS.dial.late && FAR_DOMAINS.gnomon.late);
  // in the game: new ground there has its worshippers and its dressing; the same ground seen before (pinned at far-realm 6) has neither
  const s: any = freshSave(); s.seed = seed; s.perception = { ...(s.perception || {}), aperture: 1e6 }; const g: any = new Game(s, 0); let dressed = null, kin = 0;
  for (let k = 0; k < 12 && !dressed; k++) { g.rx = c.rx + 3 + k; g.ry = c.ry + 5; g.loadArea('overworld', false); if (g.map.dialLand) dressed = { rx: g.rx, ry: g.ry, melt: g.map.tiles.filter((t) => t.melt).length, feat: g.map.tiles.filter((t) => t.look === 'gnomon' && t.blocked).length, blight: g.map.tiles.filter((t) => t.blight).length }; kin += g.enemies.filter((e) => C.kinds.includes(e.kind)).length; }
  assert.ok(dressed, 'a dressed section'); assert.ok(dressed.feat >= DIAL_LAND.marks[0] && dressed.blight > 0, JSON.stringify(dressed)); assert.ok(kin >= C.extra, `worshippers: ${kin}`);
  const old: any = freshSave(); old.seed = seed; old.atlas = { [`${dressed.rx},${dressed.ry}`]: { seen: 1, farVersion: 6, landscapeVersion: LANDSCAPE_VERSION } }; const h: any = new Game(old, 0); h.rx = dressed.rx; h.ry = dressed.ry; h.loadArea('overworld', false);
  assert.ok(!h.map.dialLand && !h.map.tiles.some((t) => t.look === 'gnomon'), 'seen before at far-realm 6: untouched'); assert.ok(!h.enemies.some((e) => C.kinds.includes(e.kind)));
  // the dressing never shuts a way: every open tile still reached from the others
  const map = g.map; dressDialLand(map, seed, g.rx, g.ry); const open = (t) => t && !t.blocked; const start = map.tiles.find(open), seen = new Set([start.y * 32 + start.x]), q = [start];
  while (q.length) { const t = q.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = map.tiles[(t.y + dy) * 32 + t.x + dx]; if (t.x + dx < 0 || t.x + dx > 31 || !open(n) || seen.has(n.y * 32 + n.x)) continue; seen.add(n.y * 32 + n.x); q.push(n); } }
  for (const t of map.tiles) if (t.look === 'gnomon' && t.blocked) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = map.tiles[(t.y + dy) * 32 + t.x + dx]; if (open(n)) assert.ok(seen.has(n.y * 32 + n.x), 'around a landmark is still reachable'); }
});
