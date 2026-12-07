// Charged fists link with the Nunchaku (tool-nunchaku.ts tickNunchaku; Tim, 2026-12-07): a fist charge counts from its press, and
// while it is held neither the link window nor the lapse runs, so a perfect charge (~0.92 s) woven with the nunchaku builds links
// as a tapped fist does (+2 started on the beat). And the weave's balance: charged fists stay the core, the Chromatic crescents
// (NUNCHAKU.tiers[*].share) are the extra, so the best natural charged weave ends a little ahead of the fists' best play.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { NUNCHAKU, nunchakuItem, nunchakuState, nunchakuTier, linkCap } from '../src/tool-nunchaku.ts';
import { IRON_FISTS as F } from '../src/brawler-spells.ts';
import { arena, frame, run, fists } from './nunchaku-helpers.ts';

const L = NUNCHAKU.link, HOLD = (F.tapGrace + F.perfect[0]) * 1000 + 1;
const gateOf = (g: any, btn: string) => Math.max(g.fistRecoverUntil || 0, btn === 'tool' ? g.toolReadyAt || 0 : 0);
// A charged fist: pressed at `at` (default: as the gate opens), held into its perfect window, let go, and left to land.
function charged(g: any, clock: any, at = 0, holdMs = HOLD) {
  while (clock.t < Math.max(at, gateOf(g, 'attack'))) frame(g, clock);
  frame(g, clock, 'attack', 'attack'); assert.ok(g.fistCharge, 'a charge starts'); const start = g.fistCharge.start;
  while (g.fistCharge && clock.t - start < holdMs) frame(g, clock, null, 'attack');
  for (let i = 0; i < 12; i++) frame(g, clock); // let go; the blow's contact
  return start;
}
const toolTap = (g: any, clock: any) => { while (clock.t < gateOf(g, 'tool')) frame(g, clock); frame(g, clock, 'tool'); };

test('a charged fist woven with the nunchaku earns a link, +2 when its charge starts on the beat', () => {
  { const { g, clock } = arena(); toolTap(g, clock); const B = g.fistBeat; charged(g, clock, B.opens + 5);
    assert.ok(g.fistBeat === null || g.fistBeat.at > B.at, 'the charged blow was thrown'); assert.equal(g.nunchaku.links, L.beatGain, 'on the beat: +2'); }
  { const { g, clock } = arena(); toolTap(g, clock); const B = g.fistBeat; charged(g, clock, B.closes + 30);
    assert.equal(g.nunchaku.links, L.gain, 'off the beat, inside the window at its press: +1'); }
  { // pressed after the window has run out: nothing, however short the hold
    const { g, clock } = arena(); toolTap(g, clock); charged(g, clock, clock.t + L.window * 1000 + 200, F.tapGrace * 1000 + 50); assert.equal(g.nunchaku.links, 0); }
  { // and the nunchaku press after a charged fist links as before
    const { g, clock } = arena(); toolTap(g, clock); const B = g.fistBeat; charged(g, clock, B.opens + 5); const n = g.nunchaku.links;
    const C = g.fistBeat; while (clock.t < Math.max(C.opens + 5, g.toolReadyAt || 0)) frame(g, clock); frame(g, clock, 'tool');
    assert.equal(g.nunchaku.links, n + L.beatGain, 'tool on the charged blow\'s beat'); }
});

test('links neither lapse nor lose their window while a fist charge is held; the let-go carries on normally', () => {
  const { g, clock } = arena(); frame(g, clock); const N = nunchakuState(g); N.links = 12; N.idle = 0; N.last = ''; N.since = 99;
  frame(g, clock, 'attack', 'attack'); assert.ok(g.fistCharge);
  const held = (F.tapGrace + F.chargeTime + .7) * 1000; // well past the lapse, short of the auto let-go
  assert.ok(held > L.lapse * 1000 * 1.5);
  while (clock.t - g.fistCharge.start < held) { frame(g, clock, null, 'attack'); assert.equal(N.links, 12, 'held: no lapse'); assert.ok(g.fistCharge, 'still charging'); }
  frame(g, clock); assert.equal(g.fistCharge, null, 'let go');
  run(g, clock, 200); assert.equal(N.links, 12, 'a fist alone adds nothing');
  run(g, clock, L.lapse * 1000); assert.equal(N.links, 5, 'after the let-go the lapse runs: one tier down');
  { // the window too: a tool press, a long charge, and the blow still links
    const a = arena(); toolTap(a.g, a.clock); charged(a.g, a.clock, a.clock.t + L.window * 1000 * .5, (F.tapGrace + F.chargeTime + .5) * 1000);
    assert.equal(a.g.nunchaku.links, L.gain, 'counted from the press'); }
});

// The weave patterns: C a perfect charged fist, F a tapped fist, T a nunchaku tap, each pressed as its gate opens (on the beat).
const pattern = (pat: string) => (g: any, t: number, st: any) => {
  st.i ??= 0; st.last ??= -1;
  if (st.hold) {
    if (g.fistCharge) { st.seen = true; if (t - g.fistCharge.start >= HOLD) { st.hold = false; return [null, null]; } return [null, 'attack']; }
    if (st.seen || t - st.at > 400) { st.hold = false; return [null, null]; } return [null, 'attack'];
  }
  const c = pat[st.i % pat.length], o = g.fistBeat ? g.fistBeat.opens : (g.fistRecoverUntil || 0), ready = c === 'T' ? Math.max(o, g.toolReadyAt || 0) : o;
  if (st.last === o || t < ready) return [null, null];
  st.last = o; st.i++;
  if (c === 'C') { st.hold = true; st.seen = false; st.at = t; return ['attack', 'attack']; }
  return [c === 'T' ? 'tool' : 'attack', null];
};
// The balance build (the report's measurement): level 15, Might/Finesse/Focus 8, Vigor 4, Resolve 1, power-10 Iron Fists and
// Nunchaku, no glyphs; foes that never move (held in place each frame, so the void's pull changes nothing) and never die.
const PACK = [[1.2, 0], [1.5, .5], [1.5, -.5], [2, .25], [2, -.25]];
function balanceArena(withTool: boolean, foes: number) {
  const s: any = freshSave(); s.seed = 'NUNCHAKU-BALANCE'; s.level = 15; s.stats = { Might: 8, Finesse: 8, Focus: 8, Vigor: 4, Resolve: 1 };
  s.equipment.primary = fists(10); s.equipment.secondary = withTool ? { ...nunchakuItem(s, false), power: 10, basePower: 10, tier: 'rare', affixes: [], glyphs: [] } : null;
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = [];
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; g.paused = false; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15, hp: 1e6 }); s.lastAim = { x: 1, y: 0 };
  const at = PACK.slice(0, foes);
  g.enemies = at.map(([x, y], i) => Object.assign(createCombatant('rootBrute', 10 + x, 10 + y), { id: `foe-${i}`, hp: 1e9, maxHp: 1e9, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [], rangedPatterns: [], unique: true }));
  const hold = () => g.enemies.forEach((e: any, i: number) => { e.x = 10 + at[i][0]; e.y = 10 + at[i][1]; e.speedMultiplier = 1e-6; });
  return { g, clock: { t: 1000 }, hold };
}
function dps(pat: string, { withTool = true, pin = -1, foes = 1, secs = 20 } = {}) {
  const { g, clock, hold } = balanceArena(withTool, foes), dealt = () => g.enemies.reduce((n: number, e: any) => n + (1e9 - e.hp), 0);
  const st: any = {}, policy = pattern(pat), step = (ms: number) => { const end = clock.t + ms; while (clock.t < end) {
    if (pin >= 0 && g.nunchaku) { g.nunchaku.links = pin ? L.tiers[pin - 1] : 0; g.nunchaku.idle = 0; }
    hold(); const [p, h] = policy(g, clock.t, st); frame(g, clock, p, h); } };
  step(3000); const a = dealt(); step(secs * 1000);
  return { dps: (dealt() - a) / secs, g };
}

test('a natural charged weave reaches tier 3 and stays there', () => {
  for (const pat of ['CT', 'CCT']) { const { g } = dps(pat, { secs: 12 }); assert.equal(g.nunchaku.links, linkCap(), pat); assert.equal(nunchakuTier(g), 3, pat); }
});

test('the balance: tier 0 never beats the fists\' best play; the best natural weave at tier 3 lands a little ahead; tiers ramp', () => {
  const fists = dps('C', { withTool: false }).dps, natural = Math.max(dps('CT').dps, dps('CCT').dps);
  const tiers = [0, 1, 2, 3].map((t) => Math.max(dps('CT', { pin: t }).dps, dps('CCT', { pin: t }).dps));
  const r = (x: number) => x / fists - 1;
  console.log(`# fists C ${fists.toFixed(0)}/s; natural weave ${r(natural) * 100 | 0}%; pinned tiers ${tiers.map((x) => (r(x) * 100).toFixed(1) + '%').join(' ')}`);
  assert.ok(r(natural) > .01 && r(natural) < .10, `best natural weave vs the fists' best: ${r(natural)}`);
  assert.ok(r(tiers[0]) < 0, `tier 0 below the fists: ${r(tiers[0])}`);
  assert.ok(tiers[1] > tiers[0] && tiers[2] > tiers[1] && tiers[3] > tiers[2], 'each tier more');
  assert.ok(r(tiers[2]) < .01, `tier 2 about the fists at most: ${r(tiers[2])}`);
  // five foes: about even or ahead, and bounded
  const f5 = dps('C', { withTool: false, foes: 5 }).dps, w5 = Math.max(dps('CT', { foes: 5 }).dps, dps('CCT', { foes: 5 }).dps);
  console.log(`# five foes: fists ${f5.toFixed(0)}/s, natural weave ${((w5 / f5 - 1) * 100).toFixed(1)}%`);
  assert.ok(w5 / f5 - 1 > -.03 && w5 / f5 - 1 < .12, `five foes ${w5 / f5 - 1}`);
});
