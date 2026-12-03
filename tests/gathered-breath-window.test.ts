// Gathered Breath widens the perfect-timing window (Tim, 2026-12-03: "it should also increase the perfect timing window... make
// it easier for you to get perfect timing"): every charged attack with a perfect window that the glyph already quickens (the
// Iron Fists' charge, every weapon art's charge (the Sky Crash's Impact Crater among them), the Quandrix slam) has it
// CHARGE_GLYPH.window.per times as wide a copy, compounding, never past `cap`, centred where it sat; the rings draw it as it is
// judged. With none set, every window is exactly as before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { GLYPHS, CHARGE_GLYPH, chargeWindowScale, perfectLo, perfectHi, normalizeSockets, socketGlyph } from '../src/glyphs.ts';
import { IRON_FISTS, fistPerfect, fistHeld, drawBrawler } from '../src/brawler-spells.ts';
import { WEAPON_ARTS, artWindow, artShare, drawWeaponArts } from '../src/weapon-arts.ts';
import { QUANDRIX, slamWindow, slamBurstShare, drawSlamRing } from '../src/quandrix-staff.ts';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { ensureLattice } from '../src/transit-lattice.ts';

const W = CHARGE_GLYPH.window, ID = CHARGE_GLYPH.id, F = IRON_FISTS, A = WEAPON_ARTS.charge, S = QUANDRIX.slam, TOP = -Math.PI / 2, TAU = Math.PI * 2;
const withCopies = (n: number) => { const g = [ID, ID, ID]; return { equipment: { primary: { glyphs: g.slice(0, Math.min(3, n)) }, secondary: { glyphs: g.slice(0, Math.max(0, Math.min(3, n - 3))) }, armor: { glyphs: g.slice(0, Math.max(0, n - 6)) } } }; };
const near = (a: number, b: number, e = 1e-9) => Math.abs(a - b) <= e;

test('the table: ×1.25 a copy, compounding, capped at ×2; none leaves it at 1; the glyph text says so', () => {
  assert.ok(Object.isFrozen(CHARGE_GLYPH) && Object.isFrozen(W)); assert.equal(W.per, 1.25); assert.equal(W.cap, 2);
  assert.equal(chargeWindowScale(freshSave()), 1, 'none'); assert.equal(chargeWindowScale(null), 1);
  for (const n of [1, 2, 3]) assert.ok(near(chargeWindowScale(withCopies(n)), W.per ** n), `${n}: ${chargeWindowScale(withCopies(n))}`);
  for (const n of [4, 6, 9]) assert.equal(chargeWindowScale(withCopies(n)), W.cap, `${n}: capped`);
  for (const h of ['melee', 'tool', 'armor']) { assert.match(GLYPHS[ID].text[h], /perfect-timing window is 25% wider/); assert.match(GLYPHS[ID].text[h], /30% sooner/); }
});

test('a window widened about its middle: the width scales with copies, capped; none is exactly the table\'s own edges', () => {
  for (const [lo, hi] of [F.perfect, A.perfect, S.perfect]) {
    assert.equal(perfectLo(lo, hi), lo); assert.equal(perfectHi(lo, hi), hi); assert.equal(perfectLo(lo, hi, 1), lo); assert.equal(perfectHi(lo, hi, .5), hi, 'never narrower');
    let last = hi - lo; for (const n of [1, 2, 3]) { const k = W.per ** n, a = perfectLo(lo, hi, k), b = perfectHi(lo, hi, k);
      assert.ok(near(b - a, (hi - lo) * k), `${n}: ×${k.toFixed(3)} as wide`); assert.ok(near((a + b) / 2, (lo + hi) / 2), 'centred where it sat'); assert.ok(b - a > last); last = b - a; }
    assert.ok(near(perfectHi(lo, hi, 9) - perfectLo(lo, hi, 9), (hi - lo) * W.cap), 'capped at ×2');
  }
  // the widest window still sits inside each charge (after the start, before the overcharge)
  assert.ok(perfectLo(F.perfect[0], F.perfect[1], W.cap) > 0); assert.ok(perfectHi(A.perfect[0], A.perfect[1], W.cap) < A.max); assert.ok(perfectHi(S.perfect[0], S.perfect[1], W.cap) < S.max);
});

test('each charged attack judges by it: the Iron Fists, the weapon arts (Impact Crater, every art) and the Quandrix slam', () => {
  const k = W.per; // one copy
  // Iron Fists (charge seconds past the tap grace)
  const fLo = perfectLo(F.perfect[0], F.perfect[1], k), fHi = perfectHi(F.perfect[0], F.perfect[1], k);
  for (const [c, none, one] of [[F.perfect[0] - .005, false, true], [F.perfect[0], true, true], [F.perfect[1], true, true], [F.perfect[1] + .005, false, true], [fLo - .005, false, false], [fHi + .005, false, false]] as [number, boolean, boolean][]) {
    assert.equal(fistPerfect(F.tapGrace + c, 1), none, `none at ${c}`); assert.equal(fistPerfect(F.tapGrace + c), none); assert.equal(fistPerfect(F.tapGrace + c, k), one, `one copy at ${c}`); }
  // the weapon arts' standard charge (the Sky Crash's Impact Crater, the Cleaver's Lava Slash, ...)
  const aLo = perfectLo(A.perfect[0], A.perfect[1], k), aHi = perfectHi(A.perfect[0], A.perfect[1], k);
  assert.equal(artWindow(.99), 'early'); assert.equal(artWindow(.99, k), 'perfect'); assert.equal(artWindow(1.31), 'late'); assert.equal(artWindow(1.31, k), 'perfect');
  assert.equal(artWindow(aLo - .01, k), 'early'); assert.equal(artWindow(aHi + .01, k), 'late'); assert.equal(artWindow(A.max, W.cap), 'overcharge', 'the overcharge never moves');
  assert.equal(artShare(.99, k), A.perfectShare); assert.ok(artShare(.99) < A.perfectShare); assert.equal(artShare(1.15), artShare(1.15, k), 'the middle: the same');
  // the Quandrix slam
  assert.equal(slamWindow(.99), 'early'); assert.equal(slamWindow(.99, k), 'perfect'); assert.equal(slamWindow(1.31, k), 'perfect'); assert.equal(slamBurstShare(1.31, k), S.burst.perfect); assert.equal(slamBurstShare(1.31), S.burst.late);
});

// A recording context: every arc's angles, with the stroke colour it was drawn in.
function recorder() { const arcs: any[] = []; let style = ''; const ctx: any = new Proxy({ canvas: { width: 800, height: 600 } }, { get(t: any, key) { if (key in t) return t[key]; if (key === 'arc') return (x: number, y: number, r: number, a0: number, a1: number) => arcs.push({ a0, a1, style }); if (key === 'createRadialGradient' || key === 'createLinearGradient') return () => ({ addColorStop() {} }); return () => {}; }, set(t: any, key, v) { if (key === 'strokeStyle') style = v; t[key] = v; return true; } }); return { ctx, arcs }; }

test('the rings draw the wider window as it is judged: the fists\' ring, the weapon art\'s ring and the slam ring', () => {
  // Quandrix: the window's arc
  for (const wd of [1, W.per, W.cap]) { const r = recorder(); drawSlamRing(r.ctx, 50, 50, 20, .5, QUANDRIX.colors, true, 0, 0, wd); const a = r.arcs.find((q) => q.style === QUANDRIX.colors.perfect);
    assert.ok(a && near(a.a0, TOP + TAU * perfectLo(S.perfect[0], S.perfect[1], wd) / S.max) && near(a.a1, TOP + TAU * perfectHi(S.perfect[0], S.perfect[1], wd) / S.max), `slam ring at ×${wd}`); }
  // a real Game with n copies in the armour: the fists' ring and a weapon art's ring
  const game = (n: number, primary: any, passives: string[] = []) => { const s: any = freshSave(); s.seed = 'WINDOW'; s.level = 15; s.equipment.armor = normalizeSockets({ id: 'armor-breath', name: 'Coat', slot: 'armor', power: 5, tier: 'relic', affixes: [] }); s.glyphs[ID] = n; for (let i = 0; i < n; i++) socketGlyph(s, 'armor', i, ID);
    s.equipment.primary = primary; s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = passives; const g: any = new Game(s, 0);
    g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) }; g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
    g.enemies = [Object.assign(createCombatant('rootBrute', 13, 10), { id: 'foe', hp: 1e9, maxHp: 1e9, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [], unique: true })]; return g; };
  const fistsItem = normalizeSockets({ id: 'p', name: 'Iron Fists', slot: 'primary', power: 10, property: 'brawler', tier: 'rare', affixes: [] });
  for (const n of [0, 2]) { const g = game(n, fistsItem), wd = g.chargeWindow(); assert.ok(near(wd, W.per ** n));
    g.lastUpdateNow = 2000; g.fistCharge = { action: 'attack', start: 2000 - 400, direction: { x: 1, y: 0 }, step: 1, scale: 1 };
    const r = recorder(); drawBrawler(r.ctx, g, (q: any) => [q.x * 32, q.y * 32], 32, 2); const lo = perfectLo(F.perfect[0], F.perfect[1], wd), span = perfectHi(F.perfect[0], F.perfect[1], wd);
    assert.ok(r.arcs.some((q) => q.style === '#fff2a8' && near(q.a0, TOP + TAU * lo / span) && near(q.a1, TOP + TAU)), `the fists' window at ×${wd.toFixed(3)}`); }
  const cleaver = { id: 'primary-verge-cleaver', name: 'Verge Cleaver', slot: 'primary', power: 10, property: 'impact', tier: 'rare', affixes: [] };
  for (const n of [0, 3]) { const g = game(n, cleaver, ['field:lava-slash']), wd = g.chargeWindow(); const clock = { t: 1000 };
    const step = (held: boolean) => { g.player.invulnerableUntil = clock.t + 1e6; g.update(.02, { state: { x: 0, y: 0 }, consume: () => false, held: (k: string) => k === 'attack' && held }, clock.t); clock.t += 20; };
    const press = (action: any) => { g.attackAction = action; try { g.primaryAttack(clock.t, { x: 1, y: 0 }); } finally { g.attackAction = null; } };
    for (let i = 0; i < WEAPON_ARTS.arm.presses; i++) { press(null); for (let q = 0; q < 40; q++) step(false); g.player.x = 10; g.player.y = 10; }
    press('attack'); for (let i = 0; i < Math.round((WEAPON_ARTS.hold.grace + .1) / .02); i++) step(true); assert.ok(g.weaponArts?.hold?.on, 'charging');
    const r = recorder(); drawWeaponArts(r.ctx, g, (q: any) => [q.x * 32, q.y * 32], 32, 1); const a = r.arcs.find((q) => q.style === WEAPON_ARTS.colors.perfect && q.a1 - q.a0 < TAU - .1);
    assert.ok(a && near(a.a0, TOP + TAU * perfectLo(A.perfect[0], A.perfect[1], wd) / A.max) && near(a.a1, TOP + TAU * perfectHi(A.perfect[0], A.perfect[1], wd) / A.max), `the art's window at ×${wd.toFixed(3)}`); }
});

test('in play: an Iron Fists charge let go just past the old window is perfect with two copies, and not with none', () => {
  const play = (n: number) => { const s: any = freshSave(); s.seed = 'WINDOW-PLAY'; s.level = 15; s.equipment.armor = normalizeSockets({ id: 'armor-breath', name: 'Coat', slot: 'armor', power: 5, tier: 'relic', affixes: [] }); s.glyphs[ID] = n; for (let i = 0; i < n; i++) socketGlyph(s, 'armor', i, ID);
    s.equipment.primary = normalizeSockets({ id: 'p', name: 'Iron Fists', slot: 'primary', power: 10, property: 'brawler', tier: 'rare', affixes: [] }); s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = [];
    const g: any = new Game(s, 0); g.map = { ...g.map, width: 40, height: 40, exits: null, objects: [], enemySpawns: [], landscape: false, tiles: Array.from({ length: 1600 }, (_, i) => ({ x: i % 40, y: Math.floor(i / 40), kind: 'ash', blocked: false })) }; g.area = 'dungeon'; g.paused = false;
    Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 }; g.enemies = [Object.assign(createCombatant('ashling', 11.2, 10), { id: 'f', hp: 1e9, maxHp: 1e9, speedMultiplier: 1e-6, speed: 0, damage: 0, cooldown: 99, meleePatterns: [], aggro: false })];
    const DT = 1 / 60; let t = 1000, used = false; const fr = (press: boolean, held: boolean) => { g.player.invulnerableUntil = t + 1e6; g.update(DT, { state: { x: 0, y: 0 }, consume: (k: string) => k === 'attack' && press && !used && (used = true), held: (k: string) => k === 'attack' && held }, t); t += DT * 1000; };
    fr(true, true); const c = g.fistCharge; assert.ok(c, 'charging'); const target = F.perfect[1] + .01; // just past the old window's end, inside two copies'
    while (fistHeld(c, t) - F.tapGrace < target) fr(false, true); fr(false, false); for (let i = 0; i < 8; i++) fr(false, false); return String(g.message || ''); };
  assert.ok(F.perfect[1] + .01 + 1 / 60 / CHARGE_GLYPH.per ** 2 < perfectHi(F.perfect[0], F.perfect[1], W.per ** 2), 'the target sits inside two copies\' window with a frame to spare');
  assert.match(play(2), /Perfect/, 'two copies: perfect'); assert.doesNotMatch(play(0), /Perfect/, 'none: late');
});
