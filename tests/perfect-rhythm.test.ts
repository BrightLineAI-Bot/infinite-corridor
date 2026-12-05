// Perfect Rhythm (Tim, 2026-12-05): each Iron Fists punch let go inside its perfect window that reaches a foe adds a stack, up to
// the cap; the first stacks raise ALL the Wayfarer's damage, the rest only the fists'; the stacks linger, refreshed by each
// perfect punch, then fall one at a time; a missed timing costs nothing. Sustained perfect play breaks even with mashing within
// a few seconds and passes it; with three Gathered Breath the charged punches are at least level with mashing. Numbers:
// brawler-spells.ts PERFECT_RHYTHM and IRON_FISTS.perfectShare. Saved at playerRuntime.fistRhythm (additive, schema 14).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, GAME_NESTED_CLOCKS } from '../src/game.ts';
import { createCombatant, wayfarerDamage, wayfarerBoostNow, WAYFARER_DAMAGE } from '../src/combat.ts';
import { IRON_FISTS, PERFECT_RHYTHM, fistOnBeat, CYCLONE_HOLD, rhythmAllBonus, rhythmFistBonus, rhythmStacks, rhythmLabel, normalizeFistRhythm, tickFistRhythm, fistHeld, fistPerfect } from '../src/brawler-spells.ts';
import { CHARGE_GLYPH } from '../src/glyphs.ts';
import { ensureLattice } from '../src/transit-lattice.ts';

const R = PERFECT_RHYTHM, F = IRON_FISTS, DT = 1 / 50;
function arena({ glyphs = [] as string[], foe = true, power = 17 } = {}) {
  const s: any = freshSave(); s.seed = 'PERFECT-RHYTHM'; s.level = 15; s.stats = { Might: 10, Finesse: 1, Focus: 1, Vigor: 4, Resolve: 1 };
  s.equipment.primary = { id: 'primary-pr', name: 'Iron Fists', slot: 'primary', property: 'brawler', power, basePower: power, tier: 'epic', affixes: [], glyphs: [...glyphs, null, null, null].slice(0, 3) };
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = [];
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = foe ? [Object.assign(createCombatant('rootBrute', 11, 10), { id: 'foe', hp: 1e9, maxHp: 1e9, unique: true, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [], rangedPatterns: [] })] : [];
  return { s, g, clock: { t: 1000 } };
}
function frame(g: any, clock: any, press = false, held = false) {
  let used = false; const p = g.player; p.invulnerableUntil = clock.t + 1e6; p.stamina = 1e6; p.hp = g.save.maxHp;
  for (const e of g.enemies) { e.x = 11; e.y = 10; }
  g.update(DT, { state: { x: 0, y: 0 }, consume: (k: string) => k === 'attack' && press && !used && (used = true), held: (k: string) => k === 'attack' && held, reset() {} }, clock.t);
  clock.t += DT * 1000;
}
const lost = (g: any) => g.enemies.reduce((a: number, e: any) => a + (1e9 - e.hp), 0);
// Policies: [press, held] for the frame at `t`.
const perfectNow = (g: any, t: number) => fistPerfect(fistHeld(g.fistCharge, t), g.chargeWindow());
const policies: any = {
  mash: () => [true, false],
  // the rhythm blow: a fresh press on the beat (or as the gate opens at the start), held to the perfect window
  rhythm: (g: any, t: number) => { if (g.fistCharge) return [false, !perfectNow(g, t)]; const ok = fistOnBeat(g.fistBeat, t) || (!g.fistBeat && t >= (g.fistRecoverUntil || 0)); return [ok, ok]; },
  // perfect charges: hold Attack (held over the gate, so never on the beat), let go on the first frame inside the perfect window
  perfect: (g: any, t: number, st: any) => { if (g.fistCharge) { if (perfectNow(g, t)) return [false, false]; return [false, true]; } return [true, true]; },
  // charges let go early (never perfect): a missed timing every time
  early: (g: any, t: number) => { if (g.fistCharge) return [false, fistHeld(g.fistCharge, t) < F.tapGrace + .3]; return [true, true]; },
};
function play(policy: string, secs: number, opts: any = {}, every?: (g: any, i: number) => void) {
  const { g, clock } = arena(opts), st = {}; const N = Math.round(secs / DT);
  for (let i = 0; i < N; i++) { const [p, h] = policies[policy](g, clock.t, st); frame(g, clock, p, h); every?.(g, i); }
  for (const e of g.effects) assert.ok(Number.isFinite(e.damage ?? 0), 'no NaN');
  return { g, clock, dps: lost(g) / secs };
}
// Break-even: the fewest stacks at which perfect play (stacks held there) deals at least mashing's rate, and the seconds of
// perfect play it takes to build them.
function breakEven(opts: any = {}) {
  const mash = play('mash', 12, opts).dps; let n = 0;
  for (; n <= R.cap; n++) if (play('perfect', 12, opts, (g) => { g.fistRhythm = { stacks: n, idle: 0, at: 0 }; }).dps >= mash) break;
  let at = Infinity; play('perfect', 20, opts, (g, i) => { if (at === Infinity && rhythmStacks(g) >= n) at = (i + 1) * DT; });
  return { n, at };
}

test('the table: a cap, an all-damage share up to a point, then the fists only; labels made once', () => {
  assert.ok(Object.isFrozen(R) && Object.isFrozen(R.all) && Object.isFrozen(R.fists));
  assert.ok(R.cap > R.all.upTo && R.all.upTo > 0 && R.linger > 0 && R.fade > 0 && R.fade < R.linger);
  for (let n = 0; n <= R.cap; n++) {
    assert.ok(Math.abs(rhythmAllBonus(n) - R.all.per * Math.min(n, R.all.upTo)) < 1e-12, `all ${n}`);
    assert.ok(Math.abs(rhythmFistBonus(n) - R.fists.per * Math.max(0, n - R.all.upTo)) < 1e-12, `fists ${n}`);
    assert.equal(rhythmLabel(n), rhythmLabel(n), 'the same string each time');
  }
  assert.equal(rhythmAllBonus(99), rhythmAllBonus(R.cap)); assert.equal(rhythmFistBonus(99), rhythmFistBonus(R.cap)); assert.equal(rhythmAllBonus(-3), 0); assert.equal(rhythmFistBonus(NaN), 0);
  assert.equal(rhythmLabel(0), ''); assert.match(rhythmLabel(R.all.upTo), /^\+25%$/); assert.match(rhythmLabel(R.cap), /^\+25% · fists \+20%$/);
  // at cap the fists strike x(1 + all) x (1 + fists): x1.5
  assert.ok(Math.abs((1 + rhythmAllBonus(R.cap)) * (1 + rhythmFistBonus(R.cap)) - 1.5) < 1e-9);
});

test('a perfect punch that reaches a foe adds a stack, to the cap; a tap, an early let-go or a perfect punch into the air adds none', () => {
  const perfect = play('perfect', 25);
  assert.equal(rhythmStacks(perfect.g), R.cap, 'capped'); assert.ok(perfect.g.fistRhythm.stacks <= R.cap);
  assert.equal(rhythmStacks(play('mash', 10).g), 0, 'mashing builds none');
  assert.equal(rhythmStacks(play('early', 10).g), 0, 'charges let go early build none');
  assert.equal(rhythmStacks(play('perfect', 10, { foe: false }).g), 0, 'perfect punches at nothing build none');
  // one stack a perfect punch; the cue: the message names it, the ring flashes gold, the HUD pulse clock is set
  const { g, clock } = arena(); const st = {}; let seen = 0;
  for (let i = 0; i < 200 && !seen; i++) { const [p, h] = policies.perfect(g, clock.t, st); frame(g, clock, p, h); seen = rhythmStacks(g); }
  assert.equal(seen, 1); assert.match(g.message, new RegExp(`Perfect! ${R.name} 1/${R.cap}\\.`)); assert.equal(g.fistFlash?.rhythm, true);
  assert.ok(g.lastUpdateNow - g.fistRhythm.at < R.cueMs);
});

test('a missed timing costs nothing: mashing or early let-goes between perfect punches keep the stacks', () => {
  const { g, clock } = arena(); g.fistRhythm = { stacks: 7, idle: 0, at: 0 }; const st = {};
  for (let i = 0; i < Math.round(4 / DT); i++) { const [p, h] = policies.early(g, clock.t, st); frame(g, clock, p, h); }
  assert.equal(rhythmStacks(g), 7);
  for (let i = 0; i < Math.round(1.5 / DT); i++) frame(g, clock, true, false);
  assert.equal(rhythmStacks(g), 7, 'still lingering at 5.5 s');
});

test('all damage vs the fists only: the first stacks raise every blow, later ones the fists\' punches alone', () => {
  // a blow that is not a fist punch (a plain brawler effect landing in the frame): only the all-damage share
  const blow = (stacks: number) => { const { g, clock } = arena(); if (stacks) g.fistRhythm = { stacks, idle: 0, at: 0 };
    g.effects.push({ id: 'probe', kind: 'iron-fist', brawler: true, x: 11.5, y: 10.45, life: .2, radius: 1, pulse: 99, untilPulse: 0, damage: 1000, pulseIndex: 0, hits: {}, glyphHost: 'melee' });
    const before = lost(g); for (let i = 0; i < 4; i++) frame(g, clock); return lost(g) - before; };
  const b0 = blow(0), b5 = blow(R.all.upTo), b10 = blow(R.cap);
  assert.ok(b0 > 0); assert.ok(Math.abs(b5 / b0 - (1 + rhythmAllBonus(R.all.upTo))) < .01, `${b5} vs ${b0}`); assert.ok(Math.abs(b10 / b5 - 1) < .01, 'past the point: no more for other blows');
  // a tapped fist punch: both shares
  const punch = (stacks: number) => { const { g, clock } = arena(); if (stacks) g.fistRhythm = { stacks, idle: 0, at: 0 }; const before = lost(g); frame(g, clock, true, false); for (let i = 0; i < 12; i++) frame(g, clock); return lost(g) - before; };
  const p0 = punch(0), p5 = punch(R.all.upTo), p10 = punch(R.cap);
  assert.ok(Math.abs(p5 / p0 - (1 + rhythmAllBonus(R.all.upTo))) < .02, `${p5} vs ${p0}`);
  assert.ok(Math.abs(p10 / p0 - (1 + rhythmAllBonus(R.cap)) * (1 + rhythmFistBonus(R.cap))) < .02, `${p10} vs ${p0}`);
  // the share rides only inside a frame: outside one (and after it) a blow lands as before
  assert.equal(wayfarerBoostNow(), 1); assert.equal(wayfarerDamage(100), Math.round(100 * WAYFARER_DAMAGE.scale));
});

test('the linger: refreshed by each perfect punch; past it a stack falls every fade; no stacks, no record', () => {
  const { g, clock } = arena(); g.fistRhythm = { stacks: 4, idle: 0, at: 0 };
  const run = (s: number) => { for (let i = 0; i < Math.round(s / DT); i++) frame(g, clock); };
  run(R.linger - .1); assert.equal(rhythmStacks(g), 4, 'all there just before the linger ends');
  run(.15); assert.equal(rhythmStacks(g), 3, 'one falls');
  run(R.fade); assert.equal(rhythmStacks(g), 2, 'one a fade');
  // a perfect punch: back up and the linger starts again
  const st = {}; for (let i = 0; i < 200 && rhythmStacks(g) < 3; i++) { const [p, h] = policies.perfect(g, clock.t, st); frame(g, clock, p, h); }
  assert.equal(rhythmStacks(g), 3); assert.ok(g.fistRhythm.idle < .2);
  run(R.linger - .3); assert.equal(rhythmStacks(g), 3, 'the linger was refreshed');
  run(.3 + 3 * R.fade + .1); assert.equal(rhythmStacks(g), 0); assert.equal(g.fistRhythm, null);
  // the pure clock: bounded, finite, one stack a fade even after a long frame (dt is capped at 1 s)
  const q: any = { fistRhythm: { stacks: R.cap, idle: 0, at: 0 } }; for (let i = 0; i < 100; i++) tickFistRhythm(q, 1e9); assert.equal(q.fistRhythm, null);
  const w: any = { fistRhythm: { stacks: 5, idle: NaN, at: 0 } }; tickFistRhythm(w, NaN); assert.equal(w.fistRhythm.stacks, 5); assert.equal(w.fistRhythm.idle, 0);
});

test('a pause or the app in the background stops the clock', () => {
  const { g, clock } = arena(); g.fistRhythm = { stacks: 6, idle: 1, at: clock.t };
  frame(g, clock); const idle = g.fistRhythm.idle;
  g.setPaused(true, clock.t); for (let i = 0; i < Math.round(30 / DT); i++) frame(g, clock); g.setPaused(false, clock.t);
  assert.equal(g.fistRhythm.stacks, 6); assert.equal(g.fistRhythm.idle, idle, 'paused: not a second passed');
  assert.ok(GAME_NESTED_CLOCKS.fistRhythm.includes('at'), 'the cue stamp shifts with a pause');
  clock.t += 60_000; frame(g, clock); assert.equal(g.fistRhythm.stacks, 6, 'a long gap between frames (backgrounded) is no time on its clock');
});

test('exact resume at schema 14: the stacks and their clock come back; old saves have none; bad records are dropped, newer ones kept', () => {
  const { g, clock } = arena(); g.fistRhythm = { stacks: 8, idle: 2.345, at: clock.t };
  const save = migrateSave(JSON.parse(JSON.stringify(g.exportSnapshot(clock.t)))); // as a reload reads it
  assert.equal(save.version, 14); assert.deepEqual(save.session.playerRuntime.fistRhythm, { v: 1, stacks: 8, idle: 2.345 });
  const back: any = new Game(save, clock.t); assert.equal(back.fistRhythm.stacks, 8); assert.equal(back.fistRhythm.idle, 2.345);
  assert.ok(clock.t - back.fistRhythm.at > R.cueMs, 'no cue replayed on load');
  assert.equal(freshSave().session.playerRuntime.fistRhythm, undefined); assert.equal(new Game(freshSave(), 0).fistRhythm ?? null, null);
  for (const bad of [null, 3, 'x', [], { v: 1, stacks: 0 }, { v: 0, stacks: 4 }, { stacks: 4 }]) assert.equal(normalizeFistRhythm(bad), null, JSON.stringify(bad));
  assert.deepEqual(normalizeFistRhythm({ v: 1, stacks: 99, idle: 1e9, extra: 'kept' }), { v: 1, stacks: R.cap, idle: R.linger, extra: 'kept' });
  assert.deepEqual(normalizeFistRhythm({ v: 1, stacks: 3, idle: 'x' }), { v: 1, stacks: 3, idle: 0 });
  const newer = { v: 2, stacks: 4, whatever: [1] }; assert.deepEqual(normalizeFistRhythm(newer), newer);
  const raw: any = freshSave(); raw.session.playerRuntime.fistRhythm = { v: 1, stacks: 'lots' }; assert.equal(migrateSave(raw).session.playerRuntime.fistRhythm, null);
  const keep: any = freshSave(); keep.session.playerRuntime.fistRhythm = newer; const m = migrateSave(keep), gm: any = new Game(m, 0);
  assert.equal(gm.fistRhythm, null); assert.deepEqual(gm.exportSnapshot(0).session.playerRuntime.fistRhythm, newer, 'a newer record survives a save');
  // a death or a journey by Wayglass ends it
  g.clearCarriedStates(); assert.equal(g.fistRhythm, null);
});

test('the HUD: a pip a stack by the vitals in both pages, written through hudSet, with a reduced-motion rule', () => {
  const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8'), css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  for (const page of ['../index.html', '../proving-ground/index.html']) {
    const html = readFileSync(new URL(page, import.meta.url), 'utf8'), m = html.match(/<div id="rhythmPips" class="shock-pips rhythm-pips off"[^>]*aria-label="Perfect Rhythm">((?:<i><\/i>)+)<b class="rhythm-label"><\/b><\/div>/);
    assert.ok(m, page); assert.equal(m[1].match(/<i>/g).length, R.cap, `${page}: one pip a stack`);
    assert.ok(html.indexOf('id="rhythmPips"') > html.indexOf('id="reloadPips"'), `${page}: by the other pips in the vitals`);
  }
  assert.match(main, /hudEl\("#rhythmPips"\)/); assert.match(main, /hudSet\(el,"data-count",String\(n\)\)/); assert.match(main, /hudSet\(el\.lastElementChild,"text",rhythmLabel\(n\)\)/);
  for (let n = 1; n <= R.cap; n++) assert.ok(css.includes(`.rhythm-pips[data-count="${n}"] i:nth-child(-n+${n})`), `pip ${n} lights`);
  assert.match(css, /body\.reduce-motion \.rhythm-pips\.gain \{ animation: none/); assert.match(css, /body\.reduce-motion \.rhythm-pips\.fading i \{ animation: none/);
});

test('the payoff: perfect charges break even with mashing within seconds and pass it; three Gathered Breath at least level; 60 s bounded', (t) => {
  const mash = play('mash', 30).dps, perfect = play('perfect', 30).dps;
  assert.ok(perfect > mash * 1.1, `perfect ${perfect.toFixed(0)} vs mash ${mash.toFixed(0)}`);
  const e = breakEven(); assert.ok(e.n >= 2 && e.n <= 6 && e.at <= 7, `perfect play matches mashing from ${e.n} stacks, built in ${e.at.toFixed(1)} s`);
  t.diagnostic(`mash ${mash.toFixed(0)} perfect ${perfect.toFixed(0)} break-even ${e.n} stacks at ${e.at.toFixed(2)} s`);
  const gb3 = play('perfect', 30, { glyphs: [CHARGE_GLYPH.id, CHARGE_GLYPH.id, CHARGE_GLYPH.id] }).dps;
  const mash3 = play('mash', 30, { glyphs: ['echo', 'ignite', 'pierce'] }).dps;
  t.diagnostic(`GB3 ${gb3.toFixed(0)} mash+Ech+Ign+Pie ${mash3.toFixed(0)}`); assert.ok(gb3 >= mash, `three Gathered Breath ${gb3.toFixed(0)} never below plain mashing ${mash.toFixed(0)}`);
  assert.ok(gb3 >= mash3 * .75, `three Gathered Breath ${gb3.toFixed(0)} within a quarter of with mashing that spent its sockets on damage ${mash3.toFixed(0)}`);
  // 60 s of perfect play: finite, stacks never past the cap, the effects list bounded
  let maxFx = 0, maxStacks = 0; play('perfect', 60, {}, (g) => { maxFx = Math.max(maxFx, g.effects.length); maxStacks = Math.max(maxStacks, g.fistRhythm?.stacks || 0); });
  assert.ok(maxFx < 30, `${maxFx} effects`); assert.equal(maxStacks, R.cap);
});

// Double stacks on the beat (Tim, 2026-12-05): the rhythm blow (a charge started on the beat and let go in its perfect window)
// adds PERFECT_RHYTHM.gain.rhythm stacks, a plain perfect release gain.perfect; the cap holds.
test('double stacks: the table; the rhythm blow adds two, a plain perfect release one; the callouts are unchanged', () => {
  assert.ok(Object.isFrozen(R.gain)); assert.deepEqual({ ...R.gain }, { perfect: 1, rhythm: 2 }); assert.equal(R.cap, 10);
  // plain perfect charges (held over the gate: never on the beat): every gain is one
  { const { g, clock } = arena(), st = {}, jumps: number[] = []; let last = 0;
    for (let i = 0; i < Math.round(12 / DT); i++) { const [p, h] = policies.perfect(g, clock.t, st); frame(g, clock, p, h); const n = rhythmStacks(g); if (n > last) jumps.push(n - last); last = n; }
    assert.ok(jumps.length >= 5 && jumps.every((j) => j === R.gain.perfect), `perfect: ${jumps}`); }
  // rhythm play: the first charge (no beat yet) is a plain perfect release, +1; every one after is a rhythm blow, +2, to the cap
  const { g, clock } = arena(), seen: [number, string][] = []; let last = 0;
  for (let i = 0; i < Math.round(10 / DT); i++) { const [p, h] = policies.rhythm(g, clock.t); frame(g, clock, p, h); const n = rhythmStacks(g); if (n !== last) seen.push([n - last, g.message]); last = n; }
  assert.deepEqual(seen.map((x) => x[0]), [1, 2, 2, 2, 2, 1], `rhythm jumps ${seen.map((x) => x[0])}`);
  assert.match(seen[0][1], new RegExp(`Perfect! ${R.name} 1/10\\.`));
  assert.match(seen[1][1], new RegExp(`Perfect rhythm! ${R.name} 3/10\\.`));
  assert.match(seen[4][1], new RegExp(`Perfect rhythm! ${R.name} 9/10\\.`));
  assert.match(seen[5][1], new RegExp(`Perfect rhythm! ${R.name} 10/10\\.`), '9 -> 10: the cap holds');
  assert.equal(g.fistRhythm.stacks, R.cap);
  // at the cap a rhythm blow adds none past it and says where it stands
  for (let i = 0; i < Math.round(3 / DT); i++) { const [p, h] = policies.rhythm(g, clock.t); frame(g, clock, p, h); assert.ok(g.fistRhythm.stacks <= R.cap); }
  assert.equal(rhythmStacks(g), R.cap); assert.match(g.message, new RegExp(`${R.name} 10/10\\.`));
  // 60 s of rhythm play: finite, bounded
  let maxFx = 0; for (let i = 0; i < Math.round(60 / DT); i++) { const [p, h] = policies.rhythm(g, clock.t); frame(g, clock, p, h); maxFx = Math.max(maxFx, g.effects.length); }
  assert.ok(maxFx < 30, `${maxFx} effects`); assert.ok(g.effects.every((e: any) => Number.isFinite(e.damage ?? 0)));
});

test('the all-damage part rides the Cyclone Heel\'s spins; the fists-only part does not', () => {
  const spun = (stacks: number) => { const { s, g, clock } = arena(); s.lattice.passives = ['field:ki-blast'];
    for (let k = 0; k < 3; k++) { frame(g, clock, true, false); for (let i = 0; i < 40; i++) frame(g, clock); }
    assert.equal(g.weaponArts.armed, true, 'armed');
    const hold = () => { if (stacks) g.fistRhythm = { stacks, idle: 0, at: 0 }; };
    hold(); frame(g, clock, true, true); for (let i = 0; i < 20; i++) { hold(); frame(g, clock, false, true); } // past the grace: spinning
    assert.equal(g.cycloneHeel?.mode, 'held', 'spinning'); const ticks0 = g.cycloneHeel.ticks, before = lost(g);
    for (let i = 0; i < 60; i++) { hold(); frame(g, clock, false, true); }
    assert.equal(g.cycloneHeel?.mode, 'held'); assert.ok(g.cycloneHeel.ticks - ticks0 >= 4, 'ticks struck');
    return { dealt: lost(g) - before, ticks: g.cycloneHeel.ticks - ticks0 }; };
  const z = spun(0), five = spun(R.all.upTo), cap = spun(R.cap);
  assert.equal(five.ticks, z.ticks); assert.equal(cap.ticks, z.ticks); assert.ok(z.dealt > 0);
  assert.ok(Math.abs(five.dealt / z.dealt - (1 + rhythmAllBonus(R.all.upTo))) < .02, `spins at ${R.all.upTo} stacks: ${five.dealt} vs ${z.dealt}`);
  assert.ok(Math.abs(cap.dealt / five.dealt - 1) < .01, `past ${R.all.upTo} stacks the spins take no more: ${cap.dealt} vs ${five.dealt}`);
  void CYCLONE_HOLD;
});
