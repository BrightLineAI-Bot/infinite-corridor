// The Atlas Stone (Tim, 2026-12-03): a Might primary, a great stone sphere about the Wayfarer's height across that rolls behind
// her. Attack bowls the one stone out and back (each foe struck once a pass); a press while it rolls out recalls it after a
// minimum distance; a press as it comes home within her striking range kicks it straight back out with a stacking damage buff
// (the perfect strike; the range widens with her melee reach). Echo 1: a
// moon that bursts into a piercing meteor shard; Echo 2: rings that widen with distance, ice (the Great Sweep's freeze).
// Awakened: the stone keeps its rings and two extra rings fly off each launch, growing, then dissipate. Titan's Hunger: hits fill a hunger; full, a held
// Attack consumes the stone (a blast, the rings at her target, a rain of meteors), then it all comes back. Numbers: ATLAS.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ATLAS, ATLAS_FIND, ATLAS_VIEW, atlasItem, isAtlasStone, ensureAtlasStone, chooseAtlasFinds, layAtlasFinds, atlasScent, openTitanPlinth, ringRadius, rollSeconds, perfectScale, perfectStacks,
  savedAtlas, restoreAtlas, liveAtlas, hungerFull, hungerLabel, drawAtlasEffects, drawAtlasStoneStd, drawTitanPlinth, atlasStdDraws, pressStone } from '../src/atlas-stone.ts';
import { generateItem, FOUND_LOOT, foundLoot, weaponKey, weaponScaling, isValidItem, primaryProfile, primaryCarryKind } from '../src/items.ts';
import { WEAPON_ARTS, AWAKENED_ARTS, artFor, awakenedFor } from '../src/weapon-arts.ts';
import { SWEEP_FREEZE } from '../src/great-sweep.ts';
import { isMeleeSource } from '../src/hit-cast-passives.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { PROGRESSION_ROWS } from '../src/progression.ts';
import { TOOL_FORMS } from '../src/lattice-fields.ts';
import { ATLAS_TRIANGLES, CLOSE_VIEW_EFFECT_MODELS } from '../src/close-view-companion-models.ts';
import { CLOSE_VIEW_HELD_GEAR } from '../src/close-view-player-presentation.ts';

const DT = .02, R = ATLAS.roll, P = ATLAS.perfect, AWAKE = { resonance: 'wildfire', version: 1 };
const TILES = () => Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false }));
function arena({ lvl = 15, awake = false, echoes = 0, foes = [[2.5, 0]] as number[][], art = false, anchored = true } = {}) {
  const s: any = freshSave(); s.seed = 'ATLAS-STONE'; s.level = lvl;
  s.equipment.primary = { ...atlasItem(s, 0), glyphs: [...Array(echoes).fill('echo'), null, null, null].slice(0, 3), ...(awake ? { awakened: { ...AWAKE } } : {}) };
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = art ? ['field:titans-hunger'] : [];
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: TILES() };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([fx, fy], i) => Object.assign(createCombatant('rootBrute', 10 + fx, 10 + fy), { id: `foe-${i}`, hp: 1e7, maxHp: 1e7, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] }, anchored ? { unique: true } : {}));
  const clock = { t: 1000 }; idle(g, clock, 3); return { s, g, clock };
}
function frame(g: any, clock: any, held = false) { g.player.invulnerableUntil = clock.t + 1e6; g.update(DT, { state: { x: 0, y: 0 }, consume: () => false, held: (k: string) => k === 'attack' && held }, clock.t); clock.t += DT * 1000; }
function idle(g: any, clock: any, n: number) { for (let i = 0; i < n; i++) frame(g, clock); }
// A press; from rest the stone is lifted over her head and thrown when the lift ends (Attack not held), so a launch runs on
// until it leaves her hands (round 2: the overhead throw).
const send = (g: any, clock: any) => { const d = g.atlasPress(clock.t, { x: 1, y: 0 }); if (d === 'launch') for (let i = 0; i < 40 && g.atlas.stone.mode === 'lift'; i++) frame(g, clock); return d; };
const cx = (g: any) => g.player.x + .5, cy = (g: any) => g.player.y + .45;
const dist = (g: any) => Math.hypot(g.atlas.stone.x - cx(g), g.atlas.stone.y - cy(g));
function spy(g: any) { const log: any[] = []; const own = g.atlasBlow.bind(g); g.atlasBlow = (e: any, amount: number, now: number, kind: string, ...rest: any[]) => { log.push({ id: e.id, kind, amount, mode: g.atlas.stone.mode }); return own(e, amount, now, kind, ...rest); }; return log; }
// Runs until the stone is home (caught), at most `n` frames; returns the frames it took.
function home(g: any, clock: any, n = 400) { for (let i = 0; i < n; i++) { frame(g, clock); if (g.atlas.stone.mode === 'follow') return i + 1; } return -1; }
// Rides the stone until it comes home within `lo`..`hi` tiles of her (the distance pressStone reads).
function ride(g: any, clock: any, lo: number, hi: number) { const S = g.atlas.stone; for (let i = 0; i < 400; i++) { if (S.mode === 'back' && dist(g) <= hi && dist(g) > lo) return dist(g); frame(g, clock); } throw new Error('never came home in range'); }
function recorder() {
  const calls = { arc: 0, nan: 0 }, noop = () => {}, grad = { addColorStop: noop };
  const check = (args: any[]) => { for (const a of args) if (typeof a === 'number' && !Number.isFinite(a)) calls.nan++; };
  return { calls, ctx: new Proxy({ canvas: { width: 800, height: 600 } } as any, { get(t, k) { if (k in t) return t[k]; if (k === 'arc' || k === 'ellipse') return (...a: any[]) => { calls.arc++; check(a); }; if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => grad; if (k === 'measureText') return () => ({ width: 10 }); return (...a: any[]) => check(a); }, set(t, k, v) { t[k] = v; return true; } }) };
}

test('the weapon: one frozen table; a Might primary, never held; its art, awakening, finds and loot are wired', () => {
  const s: any = freshSave(), w = atlasItem(s, 3);
  assert.ok([ATLAS, ATLAS.roll, ATLAS.perfect, ATLAS.moon, ATLAS.shard, ATLAS.rings, ATLAS.volley, ATLAS.hunger, ATLAS.hunger.nuke, ATLAS.hunger.meteors, ATLAS.pools, ATLAS_FIND, ATLAS_VIEW].every(Object.isFrozen));
  assert.equal(weaponKey(w), 'atlas-stone'); assert.equal(weaponScaling(w), 'might'); assert.ok(isAtlasStone(w) && isValidItem(w)); assert.equal(primaryCarryKind(w), 'atlas');
  assert.equal(primaryProfile(w).range, R.range, 'its Reach is the roll\'s'); assert.equal(CLOSE_VIEW_HELD_GEAR.atlas.grip, 'one');
  assert.ok(R.minRecall < R.range && R.turn > 0 && P.reach > R.catch && P.cap * P.per <= .3 + 1e-9);
  assert.ok([ATLAS.throw, ATLAS.push, ATLAS.carry, ATLAS.aura, ATLAS.pulse, ATLAS.pulse.volatile, ATLAS.hunger.weave].every(Object.isFrozen));
  assert.ok(['gear:atlas-stone', 'field:titans-hunger', 'awakened:ring-volley'].every((id) => PROGRESSION_ROWS.some((r: any) => r.id === id)));
  assert.equal(WEAPON_ARTS.arts['titans-hunger'].weapon, 'atlas-stone'); assert.equal(WEAPON_ARTS.arts['titans-hunger'].held, true); assert.equal(AWAKENED_ARTS.moves['ring-volley'].passive, 'titans-hunger');
  assert.ok(TOOL_FORMS['titans-hunger'].text.includes('Atlas Stone')); assert.equal(FOUND_LOOT['atlas-stone'].field, 'atlasStone'); assert.equal(FOUND_LOOT['atlas-stone'].stream, 'atlas-stone-loot:v1');
  assert.equal(ATLAS.rings.freeze, SWEEP_FREEZE.touch.mirage, 'the rings touch the Great Sweep\'s freeze meter as its Mirage blades do');
  for (const f of ['scripts/build.mjs', 'sw.js', 'proving-ground/sw.js']) assert.match(readFileSync(f, 'utf8'), /atlas-stone/, `${f} lists the module`);
});

test('the follow: at rest the stone rolls along behind her, turning over as it goes; it strikes nothing while it follows', () => {
  const { g, clock } = arena({ foes: [[-1, 0]] }); const log = spy(g); const S = g.atlas.stone;
  assert.equal(S.mode, 'follow'); assert.ok(Math.hypot(S.x - (cx(g) - ATLAS.stone.gap), S.y - cy(g)) < .05, 'behind her (she faced right)');
  for (let i = 0; i < 60; i++) { g.player.y += .06; frame(g, clock); } // she walks south
  idle(g, clock, 40); const roll0 = S.roll;
  assert.ok(Math.abs(S.x - cx(g)) < .05 && Math.abs(S.y - (cy(g) - ATLAS.stone.gap)) < .05, `behind her as she walks south (${S.x.toFixed(2)}, ${S.y.toFixed(2)})`);
  assert.ok(roll0 > 1, 'it turned over as it rolled after her');
  g.player.x += 20; frame(g, clock); assert.ok(Math.hypot(S.x - cx(g), S.y - cy(g)) < ATLAS.stone.gap + .5, 'far behind (a teleport): it is simply there');
  assert.equal(log.length, 0, 'never a blow while following');
});

test('the roll: one press sends it to full range and home; each foe on its line struck once out and once home, as the roll (melee)', () => {
  const { g, clock } = arena({ foes: [[2.5, 0], [4, .4], [3, 2.5]] }); const log = spy(g); const src: any[] = []; const own = g.landHit.bind(g); g.landHit = (e: any, a: number, now: number, s: any) => { src.push(s); return own(e, a, now, s); };
  assert.equal(send(g, clock), 'launch'); assert.equal(g.atlas.stone.mode, 'out', 'thrown'); let far = 0, frames = 0;
  for (; frames < 400 && g.atlas.stone.mode !== 'follow'; frames++) { frame(g, clock); far = Math.max(far, dist(g)); }
  assert.ok(far >= R.range + .5 && far <= R.range + .6 + 1e-6, `full range (${far.toFixed(2)})`);
  const by = (id: string, mode: string) => log.filter((q) => q.id === id && q.kind === 'roll' && q.mode === mode).length;
  for (const id of ['foe-0', 'foe-1']) { assert.equal(by(id, 'out'), 1, `${id} once out`); assert.equal(by(id, 'back'), 1, `${id} once home`); }
  assert.equal(log.filter((q) => q.id === 'foe-2').length, 0, 'off its line: untouched');
  const t = frames * DT; assert.ok(Math.abs(t - (rollSeconds(R.range) + R.turn)) < .1, `out, turn and home in ${t.toFixed(2)} s`);
  assert.ok(src.length > 0 && src.every((q) => isMeleeSource(q)), 'every roll hit is a melee source');
  assert.equal(send(g, clock), 'none', 'caught: the wait (recoverMs) before a plain send'); idle(g, clock, Math.ceil(R.recoverMs / 1000 / DT)); assert.equal(send(g, clock), 'launch');
  // it goes through primaryAttack too (Attack), with no swing and no cadence of the tool's
  idle(g, clock, 400); g.attackAction = 'attack'; try { g.primaryAttack(clock.t, { x: 1, y: 0 }); } finally { g.attackAction = null; } assert.equal(g.atlas.stone.mode, 'lift', 'Attack lifts it'); idle(g, clock, Math.ceil(ATLAS.throw.liftMs / 1000 / DT) + 1); assert.equal(g.atlas.stone.mode, 'out', 'and throws it');
  assert.equal(g.player.attackReadyAt || 0, 0, 'the tool\'s shared cooldown is never set by it');
});

test('melee reach lengthens the roll (never its width); the moon, shards, rings and meteors are not melee, the nuke is the art\'s melee blow', () => {
  const { g, clock } = arena({ foes: [] }); const reach = 1 + .2; g.glyphLoadout = ((own) => (h: string) => { const L = own(h); return { ...L, mods: { ...L.mods, range: reach } }; })(g.glyphLoadout.bind(g));
  send(g, clock); assert.ok(Math.abs(g.atlas.stone.range - R.range * reach) < 1e-9, 'the glyphs\' range lengthens it'); let far = 0; while (g.atlas.stone.mode !== 'follow') { frame(g, clock); far = Math.max(far, dist(g)); } assert.ok(far > R.range * reach + .4);
  const src = readFileSync('src/game.ts', 'utf8'), body = src.slice(src.indexOf('  atlasBlow('), src.indexOf('  skyHammerOn()'));
  assert.match(body, /kind === "roll" \|\| kind === "nuke"[^\n]*\n[^\n]*\n\s*try \{ return this\.artBlow\(/, 'the roll and the nuke: artBlow (melee)');
  assert.match(body, /_atlasRingSrc \|\|= \{ glyphHost: "melee", atlasRing: true \}/, 'the rings: the full hit route, a source that is not melee');
  assert.equal(isMeleeSource({ glyphHost: 'melee', atlasRing: true }), false); assert.equal(isMeleeSource({ melee: true, rr: 0 }), true);
  const { g: h, clock: c2 } = arena({ echoes: 2, foes: [[2, 0], [3, .8]] }); const seen: any[] = []; const own = h.landHit.bind(h); h.landHit = (e: any, a: number, now: number, s: any) => { seen.push({ melee: isMeleeSource(s), ring: !!s?.atlasRing }); return own(e, a, now, s); };
  const log = spy(h); send(h, c2); home(h, c2);
  assert.ok(seen.some((q) => q.ring && !q.melee), 'a ring hit: not melee'); assert.ok(seen.filter((q) => q.melee).length === log.filter((q) => q.kind === 'roll').length, 'only the roll\'s hits are melee');
  assert.ok(!log.some((q) => q.kind === 'plain') && log.some((q) => q.kind === 'ring'), 'no plain blows: rings and the aura strike as rings');
});

test('control: one stone; an early press recalls it at the minimum distance, a later one at once; a press as it turns or comes home does nothing', () => {
  const { g, clock } = arena({ foes: [] }); const S = g.atlas.stone;
  send(g, clock); frame(g, clock); assert.ok(S.trav < R.minRecall); assert.equal(send(g, clock), 'recall'); assert.equal(S.mode, 'out', 'it rolls on to the minimum');
  while (S.mode === 'out') frame(g, clock); assert.equal(S.mode, 'turn'); assert.ok(Math.abs(S.trav - R.minRecall) < 1e-6, `turned at the minimum (${S.trav})`);
  assert.equal(send(g, clock), 'none', 'turning: nothing'); assert.equal(g.atlas.launches, 1);
  while (S.mode === 'turn') frame(g, clock); assert.equal(S.mode, 'back'); assert.equal(send(g, clock), 'spent', 'coming home, far off: nothing (its strike used up)'); assert.equal(g.atlas.launches, 1, 'never a second stone');
  home(g, clock); idle(g, clock, 20);
  send(g, clock); idle(g, clock, 18); const d0 = S.trav; assert.ok(d0 > R.minRecall); assert.equal(send(g, clock), 'recall'); assert.equal(S.mode, 'turn', 'past the minimum: it turns at once');
  // recalled, each foe still takes one blow out and one home, and the rings follow the real distance
  const A = arena({ echoes: 2, foes: [[1.8, 0]] }); const log = spy(A.g); send(A.g, A.clock); frame(A.g, A.clock); send(A.g, A.clock); let far = 0, rmax = 0; while (A.g.atlas.stone.mode !== 'follow') { frame(A.g, A.clock); far = Math.max(far, dist(A.g)); rmax = Math.max(rmax, A.g.atlas.rings.r); }
  assert.equal(log.filter((q) => q.kind === 'roll').length, 2, 'once out, once home'); assert.ok(far < R.minRecall + .6 + .05, `recalled short (${far.toFixed(2)})`);
  assert.ok(rmax < ATLAS.rings.max - .2 && Math.abs(rmax - ringRadius(far, R.range)) < .05, `the rings by its real distance (${rmax.toFixed(2)})`);
});

test('cadence: steady tapping sends it at a decent pace, slower than the Iron Fists and faster than the Sky Crash', () => {
  const tap = (every: number, secs = 60) => { const { g, clock } = arena({ foes: [] }); let n = 0; for (let i = 0; i < secs / DT; i++) { if (i % every === 0) { const d = g.atlasPress(clock.t, { x: 1, y: 0 }); if (d === 'launch' || d === 'perfect' || d === 'relaunch') n++; } frame(g, clock); } return n; };
  const steady = tap(5); // a tap every 100 ms
  assert.ok(steady >= 50 && steady <= 140, `sends a minute, tapping: ${steady}`); assert.ok(steady < 200, 'below the Iron Fists (about 200 presses a minute)'); assert.ok(steady > 52, 'above the Sky Crash (about 52 slams a minute)');
});

test('the perfect strike: a press while it comes home within her striking range pushes it back out with +10% a stack (up to +30%); at rest a plain send', () => {
  const { g, clock } = arena({ foes: [] }); const S = g.atlas.stone, K = g.atlas, reach = g.atlasStrikeReach(clock.t);
  assert.ok(Math.abs(reach - P.reach) < 1e-9, `no reach bonus: the base range (${reach})`);
  send(g, clock); frame(g, clock); send(g, clock); const p0 = S.power;
  const d0 = ride(g, clock, R.catch + .3, reach); const at = [S.x, S.y]; assert.equal(send(g, clock), 'perfect', `inside her range (${d0.toFixed(2)} tiles)`);
  assert.equal(S.mode, 'out', 'kicked straight back out'); assert.deepEqual([S.x, S.y], at, 'from where she met it'); assert.equal(perfectStacks(g), 1); assert.ok(Math.abs(S.power - p0 * 1.1) < 1e-6, '+10%');
  assert.ok(K.flashes.some((f: any) => f.kind === 'perfect' && f.life > 0), 'the impact'); const v = g.player.attackVisual; assert.ok(v && v.profile === 'atlas' && v.weaponArt === 'atlas-push', 'the one-handed push');
  assert.equal(send(g, clock), 'recall', 'rolling out again: a press is a recall, not another strike');
  for (const n of [2, 3, 3]) { ride(g, clock, R.catch + .3, reach); assert.equal(send(g, clock), 'perfect'); assert.equal(perfectStacks(g), n, `stack ${n}`); send(g, clock); }
  assert.ok(Math.abs(S.power - p0 * perfectScale(3)) < 1e-6 && Math.abs(perfectScale(3) - 1.3) < 1e-9, 'capped at +30%');
  // missed: it reaches her side and comes to rest; the stacks are lost and the next send is a plain one
  home(g, clock); assert.equal(perfectStacks(g), 0, 'at her side: lost'); assert.equal(send(g, clock), 'none', 'the wait'); idle(g, clock, Math.ceil(R.recoverMs / 1000 / DT) + 1);
  assert.equal(send(g, clock), 'launch', 'from rest: an ordinary send'); assert.ok(Math.abs(S.power - p0) < 1e-6, 'no buff'); assert.equal(g.player.attackVisual.weaponArt, 'atlas-throw', 'the overhead throw, not the push');
});

test('the strike range is her melee reach: a reach bonus (affixes, Ember Form, Long Arm) widens the window', () => {
  const plain = arena({ foes: [] }), long = arena({ foes: [] }); long.s.equipment.primary.affixes = [...(long.s.equipment.primary.affixes || []), { id: 'reach', value: .5 }];
  const r0 = plain.g.atlasStrikeReach(plain.clock.t), r1 = long.g.atlasStrikeReach(long.clock.t); assert.ok(r1 > r0 + .5, `wider: ${r0.toFixed(2)} -> ${r1.toFixed(2)} tiles`);
  const mid = (r0 + r1) / 2;
  for (const [A, want] of [[plain, 'spent'], [long, 'perfect']] as const) { send(A.g, A.clock); frame(A.g, A.clock); send(A.g, A.clock); ride(A.g, A.clock, r0 + .05, mid + .1); assert.equal(send(A.g, A.clock), want, `at ${dist(A.g).toFixed(2)} tiles`); }
  const src = readFileSync('src/game.ts', 'utf8'); assert.match(src, /atlasStrikeReach\([^)]*\) \{ return \(ATLAS\.perfect\.reach[^\n]*characterStats\(this\.save\)\.attackReach/, 'the base range times her melee reach (skill, affix and Long Arm reach)');
});

test('the moon (one Echo glyph): rolling, it bursts on a foe and throws a meteor shard that pierces two, flies its range and bursts at its end', () => {
  const { g, clock } = arena({ echoes: 1, foes: [[2.5, 0]] }); const log = spy(g); send(g, clock);
  let shard: any = null; for (let i = 0; i < 80 && !shard; i++) { frame(g, clock); shard = g.atlas.shards.find((q: any) => q.on); }
  assert.ok(shard, 'a shard thrown'); assert.equal(g.atlas.moon.on, false, 'the moon is spent'); assert.ok(g.atlas.moon.cool > 0 && g.atlas.moon.cool <= ATLAS.moon.reform);
  assert.ok(g.atlas.flashes.some((f: any) => f.kind === 'moon'), 'its burst'); assert.ok(log.some((q) => q.kind === 'pulse'), 'the burst strikes (a pulse: the glyphs as Echo strikes)');
  let back = false; for (let i = 0; i < Math.ceil(ATLAS.moon.reform / DT) + 2 && !back; i++) { frame(g, clock); back = g.atlas.moon.on; } assert.ok(back, 'it reforms'); // (and may burst again at once, on the foe it rolls home through)
  // the shard on its own: pierces `pierce` foes on its line, ends at `range` and bursts there
  const B = arena({ echoes: 1, foes: [[2, 0], [2.6, 0], [3.2, 0], [9, 5]] }); const L = spy(B.g); const q = B.g.atlas.shards[0];
  Object.assign(q, { on: true, seq: 1, x: cx(B.g) + 1, y: cy(B.g), dx: 1, dy: 0, left: ATLAS.shard.range, power: 100 }); q.n = 0; q.hits.fill(null);
  let n = 0; while (q.on && n++ < 100) frame(B.g, B.clock);
  const hit = new Set(L.filter((x) => x.kind === 'pulse').map((x) => x.id)); assert.equal(hit.size, ATLAS.shard.pierce, `pierced ${[...hit]}`); assert.ok(!hit.has('foe-2') && !hit.has('foe-3'));
  assert.ok(Math.abs(q.x - (cx(B.g) + 1 + ATLAS.shard.range)) < .05, 'flew its range'); assert.ok(B.g.atlas.flashes.some((f: any) => f.kind === 'shard'), 'and burst at its end');
});

test('the rings (two Echo glyphs): they widen with distance and narrow home, ice through the Great Sweep\'s freeze; the stone never changes size', () => {
  const { g, clock } = arena({ echoes: 2, foes: [[3, 1.6]] }); const log = spy(g); let freeze = 0; const own = g.sweepFreezeHit.bind(g); g.sweepFreezeHit = (e: any, a: number) => { freeze++; assert.equal(a, ATLAS.rings.freeze); return own(e, a); };
  send(g, clock); const out: number[] = [], back: number[] = [];
  while (g.atlas.stone.mode !== 'follow') { frame(g, clock); const m = g.atlas.stone.mode; if (m === 'out') out.push(g.atlas.rings.r); if (m === 'back') back.push(g.atlas.rings.r); }
  for (let i = 1; i < out.length; i++) assert.ok(out[i] >= out[i - 1] - 1e-9, 'widening out'); for (let i = 1; i < back.length; i++) assert.ok(back[i] <= back[i - 1] + 1e-9, 'narrowing home');
  assert.ok(Math.max(...out) > ATLAS.rings.max - .1, 'widest at full range'); assert.equal(g.atlas.rings.r, ATLAS.rings.rest, 'at rest round the stone');
  assert.ok(log.some((q) => q.kind === 'ring') && !log.some((q) => q.kind === 'roll'), 'off the stone\'s line, the rings reach it; the stone does not');
  assert.equal(freeze, log.filter((q) => q.kind === 'ring').length, 'each ring blow touches the freeze');
  assert.ok(freeze > 0); assert.equal(ATLAS.stone.radius, .62);
});

test('awakened: each launch throws two extra rings off in two directions; they grow as they fly, never come back and dissipate; the stone keeps its rings; her aura ring stays', () => {
  const { g, clock } = arena({ awake: true, foes: [[3, 0], [2.5, 1.6], [2.5, -1.6], [-1, .3]] }); assert.equal(awakenedFor(g.save), 'ring-volley');
  const log = spy(g); send(g, clock); const fly = g.atlas.flying.filter((q: any) => q.on); assert.equal(fly.length, ATLAS.volley.count); assert.equal(ATLAS.volley.count, 2);
  const angles = fly.map((q: any) => Math.atan2(q.dy, q.dx)).sort((a: number, b: number) => a - b); assert.ok(Math.abs(angles[0] + ATLAS.volley.spread) < 1e-9 && Math.abs(angles[1] - ATLAS.volley.spread) < 1e-9, 'either side of the aim');
  assert.equal(g.atlas.rings.cool, 0, 'the stone keeps its rings'); const d0 = fly.map((q: any) => Math.hypot(q.x - cx(g), q.y - cy(g))), r0 = fly.map((q: any) => q.r);
  idle(g, clock, 10); fly.forEach((q: any, i: number) => { if (q.on) { assert.ok(Math.hypot(q.x - cx(g), q.y - cy(g)) > d0[i], 'flying away, never back'); assert.ok(q.r > r0[i], 'growing as it goes'); } });
  idle(g, clock, 60); assert.ok(log.some((q) => q.kind === 'ring' && q.id === 'foe-3'), 'her aura ring stays and strikes the foe behind her'); assert.equal(g.atlas.flying.filter((q: any) => q.on).length, 0, 'dissipated'); assert.equal(g.atlas.rings.cool, 0, 'the stone never lost its rings');
  assert.ok(new Set(log.filter((q) => q.kind === 'ring' && q.id !== 'foe-3').map((q) => q.id)).size >= 2, 'the volley strikes on its lines');
  assert.equal(send(g, clock), 'launch'); assert.equal(g.atlas.flying.filter((q: any) => q.on).length, 2, 'the next launch: a new volley');
});

test('Titan\'s Hunger: hits fill it (at most a roll\'s share each roll); full, a held Attack lifts the stone, it swells, the blast bursts round her, the rings weave, a meteor rain, and it all comes back', () => {
  const { g, clock } = arena({ art: true, echoes: 2, foes: [[2, 0], [2.6, .5], [2.3, -.5]] }); assert.equal(artFor(g.save), 'titans-hunger');
  let last = 0; for (let k = 0; k < 3; k++) { send(g, clock); home(g, clock); idle(g, clock, 20); assert.ok(g.atlas.hunger - last <= ATLAS.hunger.perRoll * 2 + 1e-9 && g.atlas.hunger > last, `roll ${k}: +${(g.atlas.hunger - last).toFixed(2)}`); last = g.atlas.hunger; }
  while (!hungerFull(g)) { send(g, clock); home(g, clock); idle(g, clock, 12); } assert.ok(g.weaponArts.armed, 'full: armed'); assert.match(hungerLabel(g) || '', /HOLD ATTACK/);
  assert.equal(send(g, clock), 'launch', 'a tap is still a send (no clash)'); assert.equal(g.atlas.consume.on, false); home(g, clock); idle(g, clock, 12);
  const log = spy(g); let shook = 0; const ownShake = g.atlasShake.bind(g); g.atlasShake = (n: number) => { shook++; return ownShake(n); };
  g.atlasPress(clock.t, { x: 1, y: 0 }); for (let i = 0; i < 15 && !g.atlas.consume.on; i++) frame(g, clock, true);
  assert.equal(g.atlas.consume.on, true, 'held past the grace: consumed'); assert.equal(g.atlas.stone.mode, 'gone'); assert.equal(g.weaponArts.armed, false); assert.ok(hungerFull(g), 'the hunger is spent at the blast, not before');
  const H = ATLAS.hunger; let n = 0; while (!g.atlas.consume.nuked && n++ < 60) frame(g, clock, true);
  assert.ok(Math.abs(g.atlas.consume.t - H.windup) < DT + 1e-9, `the blast after the swell (${g.atlas.consume.t.toFixed(2)} s)`); assert.equal(g.atlas.hunger, 0);
  assert.ok(log.filter((q) => q.kind === 'nuke').length === 3, 'the nuke round her'); assert.equal(shook, 1);
  let meteors = 0, weave = 0; for (let i = 0; i < 160 && g.atlas.consume.on; i++) { frame(g, clock); meteors = Math.max(meteors, liveAtlas(g).meteors); }
  weave = log.filter((q) => q.kind === 'ring' && q.mode === 'gone').length;
  assert.ok(meteors > 1 && meteors <= ATLAS.pools.meteors, 'a rain of meteors'); assert.equal(log.filter((q) => q.kind === 'plain' && q.mode === 'gone').length >= H.meteors.count, true, 'every meteor lands on her foes');
  const ticks = Math.floor(H.weave.seconds / H.weave.tick); assert.ok(weave >= 3 * (ticks - 1) && weave <= 3 * (ticks + 1), `the weave struck each foe every tick (${weave})`);
  assert.equal(g.atlas.consume.on, false); assert.equal(g.atlas.stone.mode, 'follow', 'the stone back'); assert.ok(g.atlas.stone.born > 0 || g.atlas.flashes.some((f: any) => f.kind === 'remat'), 'grown back in'); assert.equal(g.atlas.moon.on, true);
});

test('save: additive at schema 14; exact resume mid-roll (with perfect stacks) and mid-consume, playing on identically', () => {
  const f: any = freshSave(); assert.deepEqual(f.atlasStone, { v: 1, unlocked: false, finds: [] });
  const old: any = freshSave(); delete old.atlasStone; old.mystery = 7; const m = migrateSave(JSON.parse(JSON.stringify(old))); assert.equal(m.version, 14); assert.deepEqual(m.atlasStone.finds, []); assert.equal(m.mystery, 7);
  assert.equal(migrateSave({ ...JSON.parse(JSON.stringify(old)), atlasStone: { keep: 'me', finds: [] } }).atlasStone.keep, 'me', 'unknown fields kept');
  const resume = (A: any) => {
    const raw = serializeSave(A.g.exportSnapshot(A.clock.t)), s2: any = deserializeSave(raw); assert.ok(s2.session.playerRuntime.atlasStone, 'saved');
    const B: any = new Game(s2, A.clock.t); B.map = A.g.map; B.area = A.g.area; B.enemies = A.g.enemies.map((e: any) => ({ ...e })); Object.assign(B.player, { x: A.g.player.x, y: A.g.player.y, hp: A.g.player.hp, invulnerableUntil: 1e15 });
    restoreAtlas(B, s2.session.playerRuntime.atlasStone, A.clock.t); B.atlas.lx = A.g.atlas.lx; B.atlas.ly = A.g.atlas.ly; assert.deepEqual(savedAtlas(B, A.clock.t), savedAtlas(A.g, A.clock.t), 'every runtime number back');
    const cb = { t: A.clock.t }; for (let i = 0; i < 160; i++) { frame(A.g, A.clock); frame(B, cb); }
    assert.deepEqual(B.enemies.map((e: any) => Math.round(e.hp)), A.g.enemies.map((e: any) => Math.round(e.hp)), 'the same blows on the same foes'); assert.deepEqual(savedAtlas(B, cb.t), savedAtlas(A.g, A.clock.t));
  };
  const struck = () => { const A = arena({ echoes: 2, foes: [[2.5, 0], [4, .5]] }); send(A.g, A.clock); ride(A.g, A.clock, R.catch + .3, A.g.atlasStrikeReach(A.clock.t)); assert.equal(send(A.g, A.clock), 'perfect'); idle(A.g, A.clock, 2); return A; };
  { const A = struck(); assert.equal(A.g.atlas.stone.mode, 'out'); assert.equal(perfectStacks(A.g), 1, 'just kicked: mid-roll with a perfect stack'); resume(A); }
  { const A = struck(); for (let i = 0; i < 200 && A.g.atlas.stone.mode !== 'back'; i++) frame(A.g, A.clock); idle(A.g, A.clock, 3); assert.equal(A.g.atlas.stone.mode, 'back', 'coming home after a strike'); assert.equal(perfectStacks(A.g), 1); resume(A); }
  { const A = arena({ art: true, foes: [[2.5, 0], [3.5, .5]] }); A.g.atlas.hunger = ATLAS.hunger.need; A.g.atlasPress(A.clock.t, { x: 1, y: 0 }); for (let i = 0; i < 15 && !A.g.atlas.consume.on; i++) frame(A.g, A.clock, true); assert.ok(A.g.atlas.consume.on); for (let i = 0; i < 34; i++) frame(A.g, A.clock, true); assert.ok(A.g.atlas.consume.nuked && A.g.atlas.consume.fired > 0); resume(A); }
  // another area: only the hunger comes along; an unknown record is dropped
  const A = arena({ art: true }); A.g.atlas.hunger = 5; send(A.g, A.clock); idle(A.g, A.clock, 5); const rec = savedAtlas(A.g, A.clock.t); const C: any = new Game(freshSave(), 0); C.save.equipment.primary = atlasItem(C.save); C.area = 'overworld';
  const K = restoreAtlas(C, { ...rec, where: 'elsewhere' }); assert.ok(rec.hunger >= 5); assert.equal(K.hunger, rec.hunger); assert.equal(K.stone.mode, 'follow'); assert.equal(restoreAtlas(C, { v: 9, hunger: 9 }).hunger, 0);
});

test('determinism: the same presses on the same ground give the same stone, blows and meteors', () => {
  const run = () => { const { g, clock } = arena({ art: true, echoes: 2, awake: true, foes: [[2.5, 0], [3.5, 1], [4, -1], [1, 2]] }); for (let i = 0; i < 900; i++) { if (i % 7 === 0) send(g, clock); frame(g, clock, i > 600 && i < 640); } return JSON.stringify([savedAtlas(g, clock.t), g.enemies.map((e: any) => e.hp)]); };
  assert.equal(run(), run());
});

test('bounded: pressing every frame for 60 s with every part on (and the hunger kept full): fixed pools, no NaN, nothing grows', () => {
  const { g, clock } = arena({ art: true, echoes: 2, awake: true, foes: [[2.5, 0], [3, 2], [-2, -3], [4, -1], [0, 3], [5, 0], [1, -2]] });
  const pools = () => [g.atlas.shards.length, g.atlas.flying.length, g.atlas.meteors.length, g.atlas.flashes.length, g.atlas.stone.hits.length, g.atlas.rings.hits.length]; const size = pools(); let peak = 0;
  for (let i = 0; i < 60 / DT; i++) { send(g, clock); if (i % 300 === 0) g.atlas.hunger = ATLAS.hunger.need; frame(g, clock, i % 300 < 20); const S = g.atlas.stone;
    assert.ok(S.mode === 'gone' || [S.x, S.y, S.power, S.roll, g.atlas.rings.r].every(Number.isFinite), `finite at ${i}`); for (const q of g.atlas.flying) if (q.on) assert.ok([q.x, q.y, q.dx].every(Number.isFinite));
    const L = liveAtlas(g); peak = Math.max(peak, L.shards + L.rings + L.meteors); for (const e of g.enemies) e.hp = 1e7; }
  assert.deepEqual(pools(), size, 'the pools never grow'); assert.ok(peak <= ATLAS.pools.shards + ATLAS.pools.rings + ATLAS.pools.meteors); assert.ok(g.enemies.every((e: any) => Number.isFinite(e.hp)));
  assert.ok(g.atlas.launches > 60, 'it kept rolling');
});

test('finds: one at every Infinite tier on their own versioned key; taken, it joins the drops (share .1) and never before', () => {
  const s: any = freshSave(); s.seed = 'ATLAS-FINDS'; s.explored = { '0,0': true }; assert.equal(ATLAS_FIND.key, 'atlas-stone-find:v1');
  const rec = chooseAtlasFinds(s, 39); assert.equal(rec.finds.length, 40); assert.ok(rec.finds.every((f: any) => f.state === 'waiting' && Math.abs(f.rx) + Math.abs(f.ry) >= ATLAS_FIND.ring.min));
  const again: any = freshSave(); again.seed = 'ATLAS-FINDS'; again.explored = { '0,0': true }; assert.deepEqual(chooseAtlasFinds(again, 39).finds, rec.finds, 'from the seed');
  const f = rec.finds[39], map: any /* (2026-12-24) the newest tier: older copies still waiting are retired on a load (sky-hammer.ts TIER_KEEP); was rec.finds[3] */ = { width: 32, tiles: TILES(), objects: [], entry: { x: 16, y: 16 } };
  assert.equal(layAtlasFinds(map, s, 39, f.rx, f.ry, false), 0, 'ground seen before: never laid'); assert.equal(layAtlasFinds(map, s, 39, f.rx, f.ry, true), 1); const o = map.objects[0];
  assert.equal(o.kind, 'titanPlinth'); assert.ok(atlasScent(s, f.rx + 1, f.ry));
  let stored: any = null; const r = openTitanPlinth(s, o, (item: any) => { stored = item; return true; }); assert.ok(r.ok && r.first); assert.ok(isAtlasStone(stored)); assert.equal(s.atlasStone.unlocked, true);
  assert.equal(openTitanPlinth(s, o, () => true).first, false, 'once');
  let n = 0, prim = 0, same = true;
  for (let i = 0; i < 4000; i++) { const seed = `ATLAS-LOOT:${i}`, a = generateItem(seed, 20, null), b = generateItem(seed, 20, { found: {} }), c = generateItem(seed, 20, { found: { 'atlas-stone': true } });
    if (JSON.stringify(a) !== JSON.stringify(b)) same = false; if (isAtlasStone(a)) n = -1e9; if (a.slot === 'primary' && a.name !== c.name) { assert.ok(isAtlasStone(c)); n++; } if (a.slot === 'primary' && ['Cinder Pike', 'Verge Cleaver'].includes(a.name)) prim++; }
  assert.ok(same, 'no find: the same drops'); const share = n / prim; assert.ok(share > .07 && share < .14, `about a tenth (${share.toFixed(3)})`); assert.deepEqual(foundLoot(s), { 'atlas-stone': true });
  const src = readFileSync('src/game.ts', 'utf8'); assert.match(src, /layZipFinds\([^\n]*layAtlasFinds\(/, 'laid after the other tier finds');
});

test('both views draw it with no NaN: the stone, moon and rings y-sorted in Standard View, lifted models in Close View within budget; calm under reduced motion', () => {
  const { g, clock } = arena({ art: true, echoes: 2, awake: true, foes: [[2.5, 0], [3, 1]] }); send(g, clock); idle(g, clock, 6); g.atlas.hunger = ATLAS.hunger.need;
  const r = recorder(); drawAtlasEffects(r.ctx, g, (p: any) => [p.x * 40, p.y * 40], 40, 1.5); assert.equal(r.calls.nan, 0);
  const draws: any[] = []; assert.equal(atlasStdDraws(g, r.ctx, 40, clock.t, draws), 3, 'the stone, and her aura ring\'s far and near halves'); const D = draws[0]; assert.ok(D && Number.isFinite(D.y)); for (const d of draws) d.fn(); assert.equal(r.calls.nan, 0); assert.ok(r.calls.arc > 10);
  assert.ok(draws[1].y < g.player.y && draws[2].y > g.player.y, 'the aura\'s far half sorts before her, its near half after');
  const q = recorder(); drawAtlasStoneStd(q.ctx, 50, 50, 20, 1.3, 0, 1, 1, .5, true); drawTitanPlinth(q.ctx, { x: 3, y: 4, state: 'closed' }, 40, 1000); drawTitanPlinth(q.ctx, { x: 3, y: 4, state: 'opened' }, 40, 1000); assert.equal(q.calls.nan, 0);
  // Close View: the floor capture takes every lifted record
  const took: string[] = []; const floor = { captureActor: (v: any) => { took.push(v.pres.kind); return true; } }; const c = recorder(); drawAtlasEffects(c.ctx, g, (p: any) => [p.x * 40, p.y * 40], 40, 1.5, floor);
  assert.ok(took.some((k) => /^atlasStone[0-3]$/.test(k)) && took.includes('atlasRing') && took.includes('atlasAura'), `lifted: ${took}`);
  assert.ok([g.atlas.stone, g.atlas.moon, g.atlas.rings, g.atlas.aura, ...g.atlas.weave].every((r: any) => r.view.solid === true), 'granite, moon, rings, aura and weave stand solid (no torch fade)'); assert.ok(g.atlas.shards.every((r: any) => !r.view.solid));
  assert.match(readFileSync('src/close-view.ts', 'utf8'), /const solid = d\.enemy \|\| \(useGL && \(closeViewFolkKind\(d\.object, g\) \|\| d\.nativeAux\?\.solid === true\)\)/, 'Close View reads the flag as it does a townsperson\'s body');
  for (const [k, n] of Object.entries(ATLAS_TRIANGLES)) { assert.ok(n > 0 && n <= 256, `${k}: ${n} triangles`); assert.ok(CLOSE_VIEW_EFFECT_MODELS[k], `${k} registered`); }
  // reduced motion: the same calls with no pulsing; the stone still rolls (mechanics unchanged)
  g.presentation = { reduceMotion: true, safeMode: true }; const z = recorder(); drawAtlasEffects(z.ctx, g, (p: any) => [p.x * 40, p.y * 40], 40, 9); assert.equal(z.calls.nan, 0);
  let shook = 0; const keep = g.spinoShake; g.atlasShake(clock.t); shook = g.spinoShake === keep ? 0 : 1; assert.equal(shook, 0, 'no shake under reduced motion');
  assert.match(readFileSync('src/renderer.ts', 'utf8'), /atlasStdDraws\(g, ctx, s, now, draws\)/); assert.match(readFileSync('src/combat-visuals.ts', 'utf8'), /drawAtlasEffects\(/);
});
