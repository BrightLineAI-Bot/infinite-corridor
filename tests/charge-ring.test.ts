// The charge ring and the perfect charge for everything that charges (Tim, 2026-12-16: "with Moon Phase it's a little hard to see
// the charge level. With the other weapons you get a circle, and there's a perfect charge... let's do that for all the weapons that
// charge and everything that has a charge"), and Transpose's seal painted on the ground under the actors ("it's too bright. And
// it's in the foreground... It should just be kind of like painted on the ground").
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { CHARGE_RING, PERFECT_BONUS, CHARGE_RING_PASS, ladderWindow, ladderPerfect, perfectMul, chargeRingSpec, drawChargeRing } from '../src/charge-ring.ts';
import { CHARGE_GLYPH } from '../src/glyphs.ts';
import { WEAPON_ARTS, weaponArtsState, artWindow, artShare, drawArtRing, drawWeaponArts, drawTransposeGround } from '../src/weapon-arts.ts';
import { IRON_FISTS, fistPerfect } from '../src/brawler-spells.ts';
import { QUANDRIX } from '../src/quandrix-staff.ts';
import { NUNCHAKU } from '../src/tool-nunchaku.ts';
import { BENDERS_GOURD } from '../src/benders-gourd.ts';
import { ORBIT } from '../src/orbit-volley.ts';
import { MAGE_MASTER, mageBands, mageRelease, drawMageRing, drawMageMaster } from '../src/mage-master.ts';
import { NIGHT_HAWK, hawkBands, nightHawkRelease, drawHawkRing } from '../src/night-hawk.ts';
import { EXTINCTION, extinctionBands, extinctionRelease, drawExtinctionRing } from '../src/extinction.ts';
import { ARCHITECTS_COMPASS, compassBands, compassPerfect, compassState } from '../src/architects-compass.ts';
import { drawCompassRing } from '../src/architects-compass-view.ts';
import { ORRERY, orreryPerfect, drawOrreryRing } from '../src/tool-forms.ts';
import { MOONBEAM, moonbeamPress, tickMoonbeam, moonbeamPerfect, savedMoonbeamRuntime, restoreMoonbeamRuntime } from '../src/moonbeam.ts';
import { GREATBOW, greatbowPerfect, greatbowState, savedGreatbow, restoreGreatbow } from '../src/greatbow.ts';
import { drawChargeRings, drawMoonRing, drawBowRing } from '../src/combat-visuals.ts';
import { drawTransposeSigil, TRANSPOSE_SIGIL } from '../src/transpose-sigil.ts';
import { render } from '../src/renderer.ts';
import { arena as bowArena, hold as bowHold } from './greatbow-helpers.ts';
import { arena as compassArena, hold as compassHold } from './compass-helpers.ts';
import { whipItem } from '../src/drivers-whip.ts';

const P = CHARGE_RING.perfect, L = CHARGE_RING.look, near = (a: number, b: number, e = 1e-9) => Math.abs(a - b) <= e;

// A recording context: every stroke with its style, every arc, every fill; nothing throws.
function rec() {
  const strokes: string[] = [], fills: string[] = [], log: string[] = []; const o: any = { globalAlpha: 1, strokeStyle: '', fillStyle: '', lineWidth: 1 };
  const ctx: any = new Proxy(o, { get: (t, k: any) => {
    if (k in t) return t[k];
    if (k === 'stroke') return () => { strokes.push(String(t.strokeStyle)); log.push('stroke'); };
    if (k === 'fill') return () => { fills.push(String(t.fillStyle)); log.push('fill'); };
    if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => ({ addColorStop() {} });
    if (k === 'measureText') return () => ({ width: 10 });
    return (...a: any[]) => { log.push(String(k)); void a; };
  }, set: (t, k, v) => { t[k] = v; return true; } });
  return { ctx, strokes, fills, log };
}
const toScreen = (q: any) => [q.x * 40, q.y * 40];

// ---------------------------------------------------------------- the table
test('the table: one window and one bonus, the weapon arts\' own, and the arts\' feedback', () => {
  const C = WEAPON_ARTS.charge;
  assert.ok(Object.isFrozen(CHARGE_RING) && Object.isFrozen(P));
  assert.ok(near(P.width, C.perfect[1] - C.perfect[0]), 'the window is as wide as the arts\' window');
  assert.equal(P.share, C.perfectShare); assert.equal(P.late, C.late); assert.ok(near(PERFECT_BONUS, C.perfectShare / C.late), 'the bonus: a perfect release over a late one');
  assert.equal(CHARGE_RING.messages.perfect, WEAPON_ARTS.messages.perfect, 'the same words as the arts\' perfect release');
  assert.equal(P.widenCap, CHARGE_GLYPH.window.cap); assert.equal(L.perfect, WEAPON_ARTS.colors.perfect, 'the same gold');
  assert.equal(perfectMul(true), PERFECT_BONUS); assert.equal(perfectMul(false), 1);
  // the window: it opens with the full band, as wide as the table's, scaled with the bands, widened by Gathered Breath, never past the end
  let W = ladderWindow(2, 2.8); assert.ok(near(W.lo, 2) && near(W.hi, 2 + P.width));
  W = ladderWindow(1.4, 2.2, .7); assert.ok(near(W.hi - W.lo, P.width * .7), 'quickened with the bands');
  W = ladderWindow(2, 2.8, 1, 1.25); assert.ok(near(W.hi - W.lo, P.width * 1.25), 'Gathered Breath widens it');
  W = ladderWindow(2, 2.8, 1, 9); assert.ok(near(W.hi - W.lo, P.width * P.widenCap), 'never past the glyph\'s cap');
  W = ladderWindow(2, 2.1, 1, 2); assert.ok(near(W.hi, 2.1), 'never past the band\'s end');
  assert.equal(ladderPerfect(1.99, 2, 2.8), false); assert.equal(ladderPerfect(2, 2, 2.8), true); assert.equal(ladderPerfect(2 + P.width, 2, 2.8), true); assert.equal(ladderPerfect(2.31, 2, 2.8), false);
  assert.equal(ladderPerfect(NaN, 2, 2.8), false);
  // the modules read the table: no window of their own
  for (const f of ['mage-master', 'night-hawk', 'extinction', 'architects-compass', 'moonbeam', 'greatbow', 'tool-forms', 'trephining-blade']) {
    const src = readFileSync(new URL(`../src/${f}.ts`, import.meta.url), 'utf8'); assert.match(src, /from ["']\.\/charge-ring\.ts["']/, `${f} reads charge-ring.ts`); }
  const build = readFileSync(new URL('../scripts/build.mjs', import.meta.url), 'utf8'), sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), pg = readFileSync(new URL('../proving-ground/sw.js', import.meta.url), 'utf8');
  assert.ok(build.includes("'charge-ring'")); assert.ok(sw.includes('./src/charge-ring.js?v=')); assert.ok(pg.includes('../src/charge-ring.js?v='));
});

test('existing perfect charges are unchanged', () => {
  const C = WEAPON_ARTS.charge; assert.deepEqual([...C.perfect], [1, 1.3]); assert.equal(C.max, 2); assert.equal(C.perfectShare, 2.6); assert.equal(C.late, 1.4); assert.equal(C.overcharge, 1.6);
  assert.equal(artWindow(1.15), 'perfect'); assert.equal(artWindow(.9), 'early'); assert.equal(artWindow(1.5), 'late'); assert.equal(artShare(1.15), 2.6); assert.equal(artShare(1.5), 1.4);
  assert.deepEqual([...IRON_FISTS.perfect], [.8, 1.04]); assert.equal(IRON_FISTS.perfectShare, 2.3); assert.equal(fistPerfect(IRON_FISTS.tapGrace + .9), true); assert.equal(fistPerfect(IRON_FISTS.tapGrace + 1.2), false);
  assert.deepEqual([...QUANDRIX.slam.perfect], [1, 1.3]); assert.equal(QUANDRIX.slam.max, 2);
  assert.deepEqual([...NUNCHAKU.torrent.perfect], [.8, 1.04]); assert.equal(NUNCHAKU.torrent.perfectMul, 1.5);
  assert.deepEqual([...BENDERS_GOURD.clap.perfect], [.4, .6]); assert.equal(BENDERS_GOURD.clap.perfectShare, 2.42);
  assert.equal(ORBIT.perfectFrom, 2.0); assert.equal(ORBIT.perfect, 3.5);
});

// ---------------------------------------------------------------- every charging thing shows the ring
function blade(s: any) { return { id: 'primary-sb-test', name: 'Salvage Blade', slot: 'primary', power: 10, property: 'steady', tier: 'rare', affixes: [] }; }
function daggers() { return { id: 'primary-fourfold-daggers', name: 'Fourfold Daggers', slot: 'primary', power: 10, property: 'paired', tier: 'rare', affixes: [] }; }
function lattice(primary: any, passives: string[]) { const s: any = freshSave(); s.level = 15; s.equipment.primary = primary(s); s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = passives; return s; }
function stub(save: any, extra: any = {}) { const g: any = { save, player: { x: 10, y: 10, hp: 100, facing: 'right' }, enemies: [], presentation: {}, orreryWhere: () => 'here', chargeWindow: () => 1, chargeQuicken: () => 1, ...extra }; weaponArtsState(g); return g; }
function rings(g: any, draw: (ctx: any) => void) { const r = rec(); draw(r.ctx); return { perfect: r.strokes.includes(L.perfect), backing: r.strokes.includes(L.backing), n: r.strokes.length }; }

test('every charging thing shows the ring, its bands, its thresholds and (where it has one) the gold perfect window', () => {
  const cases: [string, any, (ctx: any, g: any) => void, boolean][] = [];
  { const g = stub(freshSave()); g.weaponArts.hold.on = true; g.weaponArts.hold.held = 1.1; g.weaponArts.art = 'lava-slash'; cases.push(['the arts\' ring (Lava Slash, Blade Stream, Cinder Javelin, Transpose, Breach, Impact Crater)', g, (c, q) => drawArtRing(c, q, toScreen, 40, 1), true]); }
  { const g = stub(lattice(blade, ['field:mage-master'])); g.weaponArts.hold.on = true; g.weaponArts.hold.held = 2.1; cases.push(['Mage Master', g, (c, q) => drawMageRing(c, q, toScreen, 40, 1), true]); }
  { const g = stub(lattice(daggers, ['field:night-hawk'])); g.weaponArts.hold.on = true; g.weaponArts.hold.held = 1; cases.push(['Night Hawk', g, (c, q) => drawHawkRing(c, q, toScreen, 40, 1), true]); }
  { const g = stub(lattice(whipItem, ['field:extinction'])); g.weaponArts.hold.on = true; g.weaponArts.hold.held = .3; cases.push(['Extinction', g, (c, q) => drawExtinctionRing(c, q, toScreen, 40, 1), true]); }
  { const g = stub(freshSave(), { compass: { hold: { elapsed: ARCHITECTS_COMPASS.hold.grace + 1 }, armed: true } }); cases.push(['the Architect\'s Compass, armed', g, (c, q) => drawCompassRing(c, q, toScreen, 40), true]); }
  { const g = stub(freshSave(), { compass: { hold: { elapsed: ARCHITECTS_COMPASS.hold.grace + 1 }, armed: false } }); cases.push(['the Architect\'s Compass, unarmed (no full band: no window)', g, (c, q) => drawCompassRing(c, q, toScreen, 40), false]); }
  { const g = stub(freshSave(), { orrery: { charge: { held: 1 } } }); cases.push(['the Aether Orrery', g, (c, q) => drawOrreryRing(c, q, toScreen, 40, 1), true]); }
  { const H = MOONBEAM.hold, g = stub(freshSave(), { moonbeam: { hold: { elapsed: H.grace + .5, a: { times: { grace: H.grace, light: H.light, medium: H.medium, full: H.full, safe: H.safe } } } } }); cases.push(['Moon Phase', g, (c, q) => drawMoonRing(c, q, toScreen, 40, 1), true]); }
  { const H = GREATBOW.hold, g = stub(freshSave(), { greatbow: { hold: { elapsed: H.grace + .5, times: { ...H } } } }); cases.push(['the Greatbow', g, (c, q) => drawBowRing(c, q, toScreen, 40, 1), true]); }
  for (const [name, g, draw, window] of cases) {
    for (const presentation of [{}, { reduceMotion: true }, { safeMode: true }, { effectiveQuality: 'low' }]) { g.presentation = presentation;
      const r = rings(g, (c) => draw(c, g)); assert.ok(r.n > 4, `${name}: the ring is drawn`); assert.ok(r.backing, `${name}: on its dark backing`); assert.equal(r.perfect, window, `${name}: the perfect window ${window ? 'shown' : 'not shown'}`); }
    // the whole pass draws it too (the rings drawn last, over every effect)
    const all = rec(); drawChargeRings(all.ctx, g, 400, 800); assert.ok(all.strokes.includes(L.backing), `${name}: the last pass draws it`);
  }
  // nothing held: no ring
  const idle = stub(lattice(blade, ['field:mage-master'])); const none = rec(); drawChargeRings(none.ctx, idle, 400, 800); assert.equal(none.strokes.length, 0, 'no hold, no ring');
});

test('the ring: thresholds ticked, gold inside the window and pulsing (still under reduced motion), bounded and allocation-free', () => {
  const R = chargeRingSpec(); Object.assign(R, { tap: 0, small: .6, full: 2, max: 2.8, lo: 2, hi: 2.3 });
  for (const [held, band] of [[.3, 'small'], [1, 'medium'], [2.1, 'full'], [2.6, 'full']] as [number, string][]) { R.held = held; const r = rec(); assert.equal(drawChargeRing(r.ctx, 100, 100, 30, R, false, 1), band); }
  R.held = 2.1; const a = rec(); drawChargeRing(a.ctx, 100, 100, 30, R, false, 1); const b = rec(); drawChargeRing(b.ctx, 100, 100, 30, R, false, 1.07);
  assert.ok(a.strokes.filter((s) => s === L.perfect).length >= 3, 'the window\'s arc, the gold fill and the pulse');
  const s1 = rec(); drawChargeRing(s1.ctx, 100, 100, 30, R, true, 1); const s2 = rec(); drawChargeRing(s2.ctx, 100, 100, 30, R, true, 5); assert.deepEqual(s1.log, s2.log, 'reduced motion: the same drawing whatever the time');
  R.held = 2.6; const late = rec(); drawChargeRing(late.ctx, 100, 100, 30, R, false, 1); assert.equal(late.strokes.filter((s) => s === L.perfect).length, 1, 'past the window: only its arc');
  const src = readFileSync(new URL('../src/charge-ring.ts', import.meta.url), 'utf8'), body = src.slice(src.indexOf('export function drawChargeRing('));
  assert.doesNotMatch(body, /new |\[\]|\{ *\w+:|Math\.hypot/, 'no allocation and no Math.hypot in the frame\'s drawing');
  // the modules leave their rings to the last pass while it is set
  const g = stub(lattice(blade, ['field:mage-master'])); g.weaponArts.hold.on = true; g.weaponArts.hold.held = 2.1; g.mageMaster = undefined;
  CHARGE_RING_PASS.deferred = true; try { const r = rec(); drawMageMaster(r.ctx, g, toScreen, 40, 1); assert.ok(!r.strokes.includes(L.perfect), 'deferred: drawn later'); } finally { CHARGE_RING_PASS.deferred = false; }
  const r = rec(); drawMageMaster(r.ctx, g, toScreen, 40, 1); assert.ok(r.strokes.includes(L.perfect), 'called alone, it draws its ring');
  const cv = readFileSync(new URL('../src/combat-visuals.ts', import.meta.url), 'utf8'), fn = cv.slice(cv.indexOf('export function drawRangedEffects('), cv.indexOf('function rangedEffects('));
  assert.ok(fn.indexOf('rangedEffects(ctx') < fn.indexOf('drawChargeRings('), 'the rings after every effect');
});

// ---------------------------------------------------------------- the perfect window and bonus, release by release
function gameArena(primary: any, passives: string[], seed: string, foes = [[1.2, 0]]) {
  const s: any = lattice(primary, passives); s.seed = seed; s.stats = { Might: 1, Finesse: 10, Focus: 5, Vigor: 5, Resolve: 1 };
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([fx, fy], i) => Object.assign(createCombatant('rootBrute', 10 + fx, 10 + fy), { id: `foe-${i}`, hp: 1e7, maxHp: 1e7, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] }));
  return g;
}

test('Night Hawk, Extinction and Mage Master: a full release inside the window is perfect; a late one is not', () => {
  { const b = hawkBands(1), go = (held: number) => { const g = gameArena(daggers, ['field:night-hawk'], 'CR-NH'); nightHawkRelease(g, 1000, held); return g; };
    const p = go(b.full + .1), l = go(b.full + P.width + .1);
    assert.equal(p.nightHawk.stats.perfects, 1); assert.equal(l.nightHawk.stats.perfects, 0); assert.match(p.message, /A perfect release!/);
    assert.ok(near(p.nightHawk.storm.power / l.nightHawk.storm.power, PERFECT_BONUS, 1e-9), 'the storm strikes the bonus harder'); }
  { const b = extinctionBands(1), go = (held: number) => { const g = gameArena(whipItem, ['field:extinction'], 'CR-EXT'); const e = g.enemies[0]; g.crippleFoe(e, 5, 1); const log: number[] = []; const own = g.artBlow.bind(g); g.artBlow = (q: any, n: number, ...rest: any[]) => { log.push(n); return own(q, n, ...rest); }; extinctionRelease(g, 1000, held); return { g, log }; };
    const p = go(b.full + .05), l = go(b.full + P.width + .2);
    assert.equal(p.g.extinction.stats.perfects, 1); assert.equal(l.g.extinction.stats.perfects, 0);
    assert.ok(p.log.length && l.log.length && near(p.log[0] / l.log[0], PERFECT_BONUS, 1e-9), `Breach strikes the bonus harder (${p.log[0]} vs ${l.log[0]})`); }
  { const b = mageBands(1), go = (held: number) => { const g = gameArena(blade, ['field:mage-master'], 'CR-MM'); g.save.mageMeter.pips = 2; assert.equal(mageRelease(g, 1000, held), true); return g; };
    const p = go(b.full + .1), l = go(b.full + P.width + .1);
    assert.equal(p.mageMaster.stats.summons, 1); assert.equal(l.mageMaster.stats.summons, 1, 'both summon');
    assert.equal(p.mageMaster.mages.find((m: any) => m.on).sublime, true, 'perfect: a sublime mage (2026-12-17)'); assert.equal(l.mageMaster.mages.find((m: any) => m.on).sublime, false); assert.equal(p.mageMaster.buff, 0, 'no Mage buff now'); assert.ok(MAGE_MASTER.sublime.damage > 0); assert.match(p.message, /Mage Master: A perfect release!/); }
  // the medium and small bands are untouched
  assert.equal(ladderPerfect(1, mageBands(1).full, mageBands(1).max), false);
});

test('the Compass, the Orrery and the Greatbow: perfect at the full band\'s start, the bonus on the release', () => {
  { const B = ARCHITECTS_COMPASS.bands; assert.equal(compassPerfect({}, B.full + .1), true); assert.equal(compassPerfect({}, B.full + P.width + .05), false);
    const go = (extra: number) => { const r: any = compassArena(); compassState(r.g).armed = true; compassHold(r.g, r.clock, (ARCHITECTS_COMPASS.hold.grace + B.full + extra) * 1000); const w = r.g.compass.worms.find((q: any) => q.on); assert.ok(w, 'the Upheaval'); return w.power; };
    assert.ok(near(go(.08) / go(P.width + .2), PERFECT_BONUS, 1e-6), 'the Upheaval strikes the bonus harder'); }
  { const C = ORRERY.charge; assert.equal(orreryPerfect({}, C.full + .1), true); assert.equal(orreryPerfect({}, C.full + P.width + .05), false); assert.equal(orreryPerfect({}, C.full - .05), false); assert.ok(C.full + P.width * P.widenCap < C.max, 'the widest window ends before the overload'); }
  { const H = GREATBOW.hold; const go = (extra: number) => { const r: any = bowArena(); const k = greatbowState(r.g); bowHold(r.g, r.clock, (H.grace + H.full + extra) * 1000); const a = k.arrows.find((q: any) => q.on && q.kind === 'great'); assert.ok(a, 'the full draw'); return a.power; };
    assert.ok(near(go(.08) / go(P.width + .25), PERFECT_BONUS, 1e-6), 'the full draw strikes the bonus harder');
    assert.equal(greatbowPerfect({}, { elapsed: H.grace + H.full + .1, times: { ...H } }), true); assert.equal(greatbowPerfect({}, { elapsed: H.grace + H.full + H.overdraw, times: { ...H } }), false, 'an overdraw is never perfect'); }
});

// Moon Phase on its own arena (moonbeam.ts is a leaf: Game supplies hooks).
function moon() {
  const g: any = { save: { equipment: { primary: { id: MOONBEAM.key, awakened: null } }, activeWeaponSlot: 'primary', moonbeam: { v: 1, gauge: 0, uses: 0, daggers: 0 } },
    player: { x: 0, y: 0, hp: 100, stamina: 100 }, enemies: [], area: 'test', map: { levelId: 'root' }, time: 0, dealt: 0, message: '',
    moonbeamPower: () => 100, moonbeamReach: (n: number) => n, moonbeamCooldownScale: () => 1, moonbeamAim: (d: any) => d || { x: 1, y: 0 }, moonbeamChargeScale: () => 1, moonbeamRephraseOn: () => false,
    moonbeamOpen: () => true, moonbeamMove() { return true; }, moonbeamDrag() {}, moonbeamBlow(e: any, n: number) { const a = Math.min(e.hp, n); e.hp -= a; this.dealt += a; return a; }, moonbeamVisual() {}, chargedRelease: () => 1, areaId: () => 'one' };
  g.enemies.push({ id: 'e0', x: 1.5, y: 0, hp: 1e7 }); return g;
}
const mrun = (g: any, seconds: number, held: boolean) => { for (let left = seconds; left > 1e-9;) { const step = Math.min(.01, left); left -= step; g.time += step * 1000; tickMoonbeam(g, step, g.time, { held: () => held }); } };

test('Moon Phase: the full tier\'s window, its bonus on the release, and a held charge resumed exactly', () => {
  const H = MOONBEAM.hold, go = (t: number, resume = false) => { let g = moon(); assert.equal(moonbeamPress(g, g.time, { x: 1, y: 0 }, 'attack'), true); mrun(g, H.grace + t, true);
    if (resume) { const snap = JSON.parse(JSON.stringify(savedMoonbeamRuntime(g))); const r = moon(); r.time = g.time; restoreMoonbeamRuntime(r, snap); g = r; mrun(g, .02, true); }
    mrun(g, .01, false); mrun(g, 3, false); return g; };
  const p = go(H.full + .08), l = go(H.full + P.width + .2);
  assert.match(p.message, /Moon Phase: A perfect release!/); assert.equal(l.message, '');
  assert.ok(p.dealt > 0 && near(p.dealt / l.dealt, PERFECT_BONUS, 1e-6), `the full move strikes the bonus harder (${p.dealt} vs ${l.dealt})`);
  const r = go(H.full + .06, true); assert.match(r.message, /A perfect release!/, 'a held charge saved and restored mid-hold keeps its window'); assert.ok(near(r.dealt, p.dealt, 1e-6), 'and its damage');
  const a = { times: { grace: H.grace, light: H.light, medium: H.medium, full: H.full, safe: H.safe } };
  assert.equal(moonbeamPerfect({}, a, H.full + .01), true); assert.equal(moonbeamPerfect({}, a, H.full - .01), false); assert.equal(moonbeamPerfect({}, a, H.full + P.width + .01), false);
});

test('the Greatbow: a held draw saved mid-hold and restored keeps its perfect window', () => {
  const H = GREATBOW.hold, r: any = bowArena(); const k = greatbowState(r.g);
  k.hold = { action: 'attack', elapsed: H.grace + H.full + .05, released: false, dir: { x: 1, y: 0 }, times: { ...H }, power: 10 };
  const snap = JSON.parse(JSON.stringify(savedGreatbow(r.g))); const r2: any = bowArena(); restoreGreatbow(r2.g, snap); const h2 = r2.g.greatbow.hold;
  assert.ok(h2 && near(h2.elapsed, k.hold.elapsed, 1e-3), 'the hold resumes'); assert.equal(greatbowPerfect(r2.g, h2), greatbowPerfect(r.g, k.hold)); assert.equal(greatbowPerfect(r2.g, h2), true);
});

// ---------------------------------------------------------------- Transpose's seal, painted on the ground
test('Transpose\'s seal: dimmed to paint and drawn in the ground pass, before the actors, in both views', () => {
  const D = TRANSPOSE_SIGIL.decal; assert.ok(D.layers <= .5 && D.bed <= .15 && D.corona <= .5 && D.band + D.bandPulse <= .25 && D.bandStill <= .25, 'faint: the actors stay readable');
  const C = WEAPON_ARTS.colors; let maxA = 0; const ctx: any = new Proxy({}, { get: (t: any, k: any) => (k in t ? t[k] : k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}), set: (t: any, k: any, v: any) => { if (k === 'globalAlpha') maxA = Math.max(maxA, v); if (k === 'globalCompositeOperation') assert.equal(v, 'source-over', 'never additive'); t[k] = v; return true; } });
  assert.ok(drawTransposeSigil(ctx, 100, 100, 80, 1, 1, true, false, false, C) > 0); assert.ok(maxA <= .5, `no bright layer (${maxA})`);
  // the renderer's ground pass draws it before the actors are sorted and drawn; the effects pass (over the actors) no longer does
  const src = readFileSync(new URL('../src/renderer.ts', import.meta.url), 'utf8'), body = src.slice(src.indexOf('export function render('));
  const at = body.indexOf('drawTransposeGround('), sorted = body.indexOf('draws.sort(');
  assert.ok(at > 0 && at < sorted && at < body.indexOf('const draws = [];'), 'in the ground pass, before the actors');
  const s: any = freshSave(); s.seed = 'SIGIL-GROUND'; const g: any = new Game(s, 0); g.paused = false; s.session.paused = false;
  const K = weaponArtsState(g); Object.assign(K.seal, { on: true, x: g.player.x + .5, y: g.player.y + .45, left: 5, age: 1, power: 10, tick: 1 }); K.where = g.orreryWhere?.() ?? K.where;
  const fills: string[] = []; const screen: any = new Proxy({ canvas: null, globalAlpha: 1, fillStyle: '' }, { get: (t: any, k: any) => (k in t ? t[k] : k === 'fill' ? () => { fills.push(String(t.fillStyle)); } : k === 'measureText' ? () => ({ width: 10 }) : k === 'getTransform' ? () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) : k === 'createRadialGradient' || k === 'createLinearGradient' || k === 'createPattern' ? () => ({ addColorStop() {} }) : k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4) }) : () => {}), set: (t: any, k: any, v: any) => { t[k] = v; return true; } });
  assert.ok(drawTransposeGround(screen, g, 40, 0) > 0, 'the ground pass draws it'); fills.length = 0;
  render(screen, g, 390, 844, 1000); assert.ok(fills.includes(C.sealDeep), 'the standard view\'s render paints it in its ground pass');
  const fx = rec(); drawWeaponArts(fx.ctx, g, toScreen, 40, 1); assert.ok(!fx.fills.includes(C.sealDeep), 'the effects pass over the actors no longer paints it');
});
