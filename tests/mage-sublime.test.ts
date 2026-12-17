// Sublime mages (Tim, 2026-12-17; src/mage-master.ts MAGE_MASTER.sublime): "Mage Master's perfect charge window should give you
// sublime mages, so you can tell you got a sublime mage: their crystals will be red, at the top of their staffs. They can do like
// five percent more damage." A perfect full release summons a sublime mage (in place of 2026-12-16's Mage buff); a perfect
// gathering banks the sublime for the next mage. Integration tests on a full Game (the real release, cast and damage paths).
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { normalizeSockets, socketGlyph } from '../src/glyphs.ts';
import { WEAPON_ARTS } from '../src/weapon-arts.ts';
import { MAGE_MASTER, mageBands, mageRelease, liveMages, ensureMageMeter, mageSublimeBanked, drawMageMaster, drawMageBody, restoreMageMaster, savedMageMaster } from '../src/mage-master.ts';
import { CHARGE_RING } from '../src/charge-ring.ts';
import { TOOL_FORMS } from '../src/lattice-fields.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';

const M = MAGE_MASTER, B = M.bands, G = WEAPON_ARTS.hold.grace, DT = .02, V = M.view;
const PERFECT = mageBands(1).full + CHARGE_RING.perfect.width / 3, LATE = B.full + .5;
function arena({ foes = [[3, 0]] as any[], pips = 0, echo = 0 } = {}) {
  const s: any = freshSave(); s.seed = 'MAGE-SUBLIME'; s.level = 15; s.equipment.primary = { id: 'primary-sb-test', name: 'Salvage Blade', slot: 'primary', power: 10, property: 'steady', tier: 'rare', affixes: [] };
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = ['field:mage-master'];
  if (echo) { s.equipment.primary = normalizeSockets(s.equipment.primary); s.glyphs.echo = echo; for (let i = 0; i < echo; i++) assert.equal(socketGlyph(s, 'melee', i, 'echo').ok, true); }
  s.mageMeter.pips = pips;
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([fx, fy]: any, i: number) => Object.assign(createCombatant('ashling', 10 + fx, 10 + fy), { id: `foe-${i}`, hp: 1e6, maxHp: 1e6, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] }));
  return { s, g, clock: { t: 1000 } };
}
function frame(g: any, clock: any, held = false) { g.player.invulnerableUntil = clock.t + 1e6; g.update(DT, { state: { x: 0, y: 0 }, consume: () => false, held: (k: string) => k === 'attack' && held }, clock.t); clock.t += DT * 1000; }
const idle = (g: any, clock: any, seconds: number) => { for (let i = 0; i < Math.round(seconds / DT); i++) frame(g, clock, false); };
const press = (g: any, clock: any) => g.primaryAttack(clock.t, { x: 1, y: 0 });
function arm(g: any, clock: any) { for (let i = 0; i < WEAPON_ARTS.arm.presses; i++) { press(g, clock); idle(g, clock, .8); } Object.assign(g.player, { x: 10, y: 10 }); }
function spyBlows(g: any) { const log: number[] = []; const own = g.mageBlow.bind(g); g.mageBlow = (e: any, amount: number, ...rest: any[]) => { log.push(amount); return own(e, amount, ...rest); }; return log; }
const near = (a: number, b: number, eps = 1e-9) => Math.abs(a - b) <= eps;
const on = (g: any) => g.mageMaster.mages.filter((m: any) => m.on);

test('the table: sublime +5% in MAGE_MASTER, the Mage buff no longer on the perfect, the Lattice text says so', () => {
  assert.ok(Object.isFrozen(M.sublime)); assert.equal(M.sublime.damage, .05); assert.equal((M as any).perfect, undefined, 'perfect.buffSeconds removed');
  assert.match(TOOL_FORMS['mage-master'].text, /sublime: a red crystal tops its staff and it deals 5% more damage/);
  assert.ok(PERFECT > B.full && PERFECT < LATE);
  for (const k of ['crystal', 'crystalCore', 'sublime', 'sublimeCore', 'sublimeCharge', 'glow', 'charge', 'seal', 'shadow', 'orb']) assert.match((V as any)[k], /^#[0-9a-f]{6}$/, `view.${k}`);
});

test('a perfect full release summons a sublime mage (no Mage buff); a late one an ordinary mage', () => {
  for (const [held, want] of [[PERFECT, true], [LATE, false]] as const) {
    const { s, g, clock } = arena({ pips: 2 }); mageRelease(g, clock.t, LATE); // one ordinary mage out first: the summon path
    assert.equal(mageRelease(g, clock.t, held), true); const K = g.mageMaster, newest = on(g).sort((a: any, b: any) => b.seq - a.seq)[0];
    assert.equal(newest.sublime, want); assert.equal(on(g).filter((m: any) => m.sublime).length, want ? 1 : 0);
    assert.equal(K.buff, 0, 'no Mage buff from a full release'); assert.equal(K.stats.perfects, want ? 1 : 0); assert.equal(K.stats.sublimes, want ? 1 : 0);
    if (want) assert.match(g.message, /^Mage Master: A perfect release! A sublime mage answers/); else assert.doesNotMatch(g.message, /sublime|perfect/i);
    assert.equal(s.mageMeter.pips, 0);
  }
  // no pip: a perfect release still fizzles (the charge kept), nothing sublime
  const z = arena({ pips: 0 }); mageRelease(z.g, z.clock.t, LATE); z.s.mageMeter.pips = 1; mageRelease(z.g, z.clock.t, LATE);
  assert.equal(mageRelease(z.g, z.clock.t, PERFECT), false); assert.equal(z.g.mageMaster.stats.sublimes, 0); assert.equal(z.g.mageMaster.stats.perfects, 0);
});

test('a perfect gathering (no mage out, empty meter) banks the sublime for the next mage those pips summon', () => {
  const { s, g, clock } = arena({ pips: 0 });
  assert.equal(mageRelease(g, clock.t, PERFECT), true); assert.equal(liveMages(g).mages, 0); assert.equal(s.mageMeter.pips, M.noMage.pips);
  assert.equal(s.mageMeter.sublime, true); assert.equal(mageSublimeBanked(s), true); assert.match(g.message, /A perfect release! .*next mage will be sublime/);
  mageRelease(g, clock.t, LATE); assert.equal(on(g)[0].sublime, true, 'the next mage (a late release) is sublime'); assert.equal(s.mageMeter.sublime, undefined, 'the bank spent');
  mageRelease(g, clock.t, LATE); assert.equal(on(g).filter((m: any) => m.sublime).length, 1, 'the one after is ordinary');
  // a perfect summon with the bank held keeps the bank for the next
  const b = arena({ pips: 0 }); mageRelease(b.g, b.clock.t, PERFECT); mageRelease(b.g, b.clock.t, PERFECT);
  assert.equal(b.s.mageMeter.sublime, true); mageRelease(b.g, b.clock.t, LATE); assert.equal(on(b.g).filter((m: any) => m.sublime).length, 2); assert.equal(b.s.mageMeter.sublime, undefined);
  // the "two" switch: a perfect release makes both sublime
  const t = arena({ pips: 1 }); mageRelease(t.g, t.clock.t, PERFECT, 'two'); assert.equal(on(t.g).length, M.noMage.mages); assert.ok(on(t.g).every((m: any) => m.sublime));
});

test('+5% on everything a sublime mage deals: orbs, the touch, great orbs and their rings, Echo copies', () => {
  const run = (held: number) => {
    const { g, clock } = arena({ foes: [[3, 0]], pips: 1, echo: 1 }); arm(g, clock); const log = spyBlows(g);
    assert.equal(mageRelease(g, clock.t, held), true); const K = g.mageMaster;
    for (let i = 0; i < 400 && K.stats.orbHits < 3; i++) frame(g, clock); // orbs and their Echo copies land
    const orbs = log.splice(0);
    for (let i = 0; i < 200 && liveMages(g).orbs + liveMages(g).echoes > 0; i++) frame(g, clock); log.length = 0;
    Object.assign(g.enemies[0], { x: on(g)[0].x - .5 + .3, y: on(g)[0].y - .45 }); // a foe touching the mage
    const t0 = K.stats.touches; hold(g, clock, (B.small + B.full) / 2, true); assert.ok(K.stats.touches > t0, 'touches');
    const touches = log.splice(0); frame(g, clock, false); // the release: each mage lobs a great orb
    for (let i = 0; i < 300 && (K.stats.waveHits < 2 || liveMages(g).bigs + liveMages(g).waves + liveMages(g).echoes > 0); i++) frame(g, clock);
    const waves = log.splice(0); assert.ok(K.stats.echoes > 0, 'Echo copies fired');
    return { orbs, touches, waves, power: g.magePower() };
  };
  function hold(g: any, clock: any, seconds: number, keep: boolean) { press(g, clock); for (let i = 0; i < Math.round((G + seconds) / DT); i++) frame(g, clock, true); if (!keep) frame(g, clock, false); }
  const p = run(PERFECT), l = run(LATE); assert.ok(near(p.power, l.power, 1e-9), 'the same mage power');
  for (const k of ['orbs', 'touches', 'waves'] as const) {
    assert.ok(p[k].length >= 2 && p[k].length === l[k].length, `${k}: ${p[k].length} vs ${l[k].length}`);
    for (let i = 0; i < p[k].length; i++) assert.ok(near(p[k][i] / l[k][i], 1 + M.sublime.damage, 1e-9), `${k}[${i}]: ${p[k][i]} vs ${l[k][i]}`);
  }
  assert.ok(new Set(p.orbs.map((n) => Math.round(n * 1e6))).size >= 2, 'the orb and its smaller Echo copy both carry it');
});

test('the red crystal: drawn in both views (Standard and Close View cards), red-orange while charging, never on an ordinary mage', () => {
  const fills = (g: any, capture = false) => { const seen = new Set<string>(); const ctx: any = new Proxy({}, { get: (o: any, k) => (k in o ? o[k] : typeof k === 'string' ? () => {} : undefined), set: (o: any, k, v) => { if (k === 'fillStyle' || k === 'strokeStyle') seen.add(String(v)); o[k] = v; return true; } });
    const toScreen = (q: any) => [q.x * 40, q.y * 40];
    if (capture) { let cards = 0; drawMageMaster(ctx, g, toScreen, 40, 1.5, { captureActor: (spec: any) => { if (spec.source?.i !== undefined) { cards++; spec.draw(ctx, 40); } return true; } }); assert.ok(cards >= 1, 'Close View: the mage lifted as a card'); }
    else drawMageMaster(ctx, g, toScreen, 40, 1.5);
    return seen; };
  const sub = arena({ pips: 1 }); mageRelease(sub.g, sub.clock.t, PERFECT); idle(sub.g, sub.clock, M.mages.rise + .1);
  const plain = arena({ pips: 1 }); mageRelease(plain.g, plain.clock.t, LATE); idle(plain.g, plain.clock, M.mages.rise + .1);
  for (const capture of [false, true]) {
    const a = fills(sub.g, capture), b = fills(plain.g, capture);
    assert.ok(a.has(V.sublime) && a.has(V.sublimeCore), `sublime red (${capture ? 'Close' : 'Standard'} View)`); assert.ok(!b.has(V.sublime) && !b.has(V.sublimeCore), 'an ordinary mage keeps its violet');
    assert.ok(b.has(V.crystal));
  }
  // charging in the medium band: red-orange, not the gold
  sub.g.mageMaster.mages.forEach((m: any) => { if (m.on) m.glow = 1; }); plain.g.mageMaster.mages.forEach((m: any) => { if (m.on) m.glow = 1; });
  for (const capture of [false, true]) { const a = fills(sub.g, capture), b = fills(plain.g, capture); assert.ok(a.has(V.sublimeCharge) && a.has(V.sublime)); assert.ok(b.has(V.charge) && !b.has(V.sublimeCharge)); }
  // the colours: a clear red, apart from the gold charge
  const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const [r, gg, bb] = rgb(V.sublime); assert.ok(r > 220 && gg < 80 && bb < 80, 'a clear red');
  const [cr, cg] = rgb(V.sublimeCharge), [, gg2] = rgb(V.charge); assert.ok(cr > 220 && cg < 120 && gg2 > 200, 'red-orange charge against the gold');
  // the body alone, both ways, no throw under reduced motion
  const ctx: any = new Proxy({}, { get: (o: any, k) => (k in o ? o[k] : () => {}), set: (o: any, k, v) => { o[k] = v; return true; } });
  drawMageBody(ctx, 100, 100, 40, 1, 0, true, 1, -1, 0, 1, 1, true, .5, true); drawMageBody(ctx, 100, 100, 40, 1, 0, false, 1, 1, 0, 0, 0, false, 1, true);
});

test('save: the sublime flag on the mage resumes exactly (additive at schema 14); the banked sublime rides the meter', () => {
  const { s, g, clock } = arena({ foes: [[6, 0]], pips: 2 }); mageRelease(g, clock.t, PERFECT); Object.assign(g.player, { x: 12, y: 12 }); mageRelease(g, clock.t, LATE); idle(g, clock, .6);
  const rec = savedMageMaster(g); assert.equal(rec.mages.filter((q: any) => q.sublime === true).length, 1); assert.ok(rec.mages.some((q: any) => !('sublime' in q)), 'an ordinary mage\'s record unchanged');
  const snap = g.exportSnapshot(clock.t); const r: any = new Game(deserializeSave(serializeSave(snap)), clock.t + 10);
  const flags = (x: any) => on(x).map((m: any) => [Math.round(m.x * 100), m.sublime]).sort((a: any, b: any) => a[0] - b[0]);
  assert.deepEqual(flags(r), flags(g)); assert.equal(r.save.version, 14);
  // an older record (no flag) resumes ordinary; a nonsense flag is not sublime
  const old = JSON.parse(JSON.stringify(rec)); old.mages[0].sublime = 'yes'; restoreMageMaster(r, old); assert.ok(on(r).every((m: any) => m.sublime === false));
  // the bank: kept through the save, dropped with no pip, unknown fields kept; fresh saves carry no flag
  const b = arena({ pips: 0 }); mageRelease(b.g, b.clock.t, PERFECT); const back: any = new Game(deserializeSave(serializeSave(b.g.exportSnapshot(b.clock.t))), b.clock.t + 10);
  assert.equal(back.save.mageMeter.sublime, true); assert.equal(mageSublimeBanked(back.save), true);
  assert.deepEqual(freshSave().mageMeter, { pips: 0, hits: 0 });
  const odd: any = freshSave(); odd.mageMeter = { pips: 2, hits: 1, sublime: true, future: 1 }; assert.deepEqual(migrateSave(JSON.parse(JSON.stringify(odd))).mageMeter, { pips: 2, hits: 1, sublime: true, future: 1 });
  assert.deepEqual(ensureMageMeter({ mageMeter: { pips: 0, sublime: true } } as any).mageMeter, { pips: 0, hits: 0 }, 'no pip: no bank');
  assert.deepEqual(ensureMageMeter({ mageMeter: { pips: 1, sublime: 1 } } as any).mageMeter, { pips: 1, hits: 0 }, 'only true banks');
  void s;
});

test('sublime mages are ordinary for the cap and the pylon; 60 s of perfect summons each frame: bounded, finite', () => {
  const { s, g, clock } = arena({ foes: [[3, 0], [-2, 1], [1, -3]], pips: 3, echo: 1 });
  for (let i = 0; i < 5; i++) { s.mageMeter.pips = 3; mageRelease(g, clock.t, PERFECT); } assert.equal(liveMages(g).mages, M.mages.cap, 'the cap'); assert.ok(on(g).every((m: any) => m.sublime));
  frame(g, clock); assert.equal(g.mageMaster.pylonN, M.mages.cap, 'each counts once for the pylon'); assert.ok(near(g.mageMaster.pylonN * M.pylon.spellDamage, M.pylon.cap, 1e-9));
  const K = g.mageMaster, sizes = () => [K.mages.length, K.orbs.length, K.bigs.length, K.waves.length, K.echoes.length, K.flashes.length], first = sizes();
  for (let i = 0; i < 60 / DT; i++) { s.mageMeter.pips = 3; if (i % 7 === 0) mageRelease(g, clock.t, i % 14 ? PERFECT : (B.small + B.full) / 2); frame(g, clock); }
  assert.deepEqual(sizes(), first, 'the pools never grow'); assert.ok(liveMages(g).mages <= M.mages.cap);
  for (const o of K.orbs) assert.ok(Number.isFinite(o.power)); for (const e of g.enemies) assert.ok(Number.isFinite(e.hp) && Number.isFinite(e.x));
  assert.ok(K.stats.sublimes > 10 && K.stats.waveHits > 0, JSON.stringify(K.stats));
});
