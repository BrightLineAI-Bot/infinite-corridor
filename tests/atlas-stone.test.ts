// The Atlas Stone (Tim, 2026-12-03): a Might primary, a great stone sphere about the Wayfarer's height across that rolls behind
// her. Attack bowls the one stone out and back (each foe struck once a pass); a press while it rolls out recalls it after a
// minimum distance; a press as it comes home relaunches it at once with a stacking damage buff (the perfect catch). Echo 1: a
// moon that bursts into a piercing meteor shard; Echo 2: rings that widen with distance, ice (the Great Sweep's freeze).
// Awakened: the rings fly off in three directions each launch and grow back. Titan's Hunger: hits fill a hunger; full, a held
// Attack consumes the stone (a blast, the rings at her target, a rain of meteors), then it all comes back. Numbers: ATLAS.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ATLAS, ATLAS_FIND, ATLAS_VIEW, atlasItem, isAtlasStone, ensureAtlasStone, chooseAtlasFinds, layAtlasFinds, atlasScent, openTitanPlinth, ringRadius, rollSeconds, perfectScale, perfectStacks,
  savedAtlas, restoreAtlas, liveAtlas, hungerFull, hungerLabel, drawAtlasEffects, drawAtlasStoneStd, drawTitanPlinth, atlasStdDraw, pressStone } from '../src/atlas-stone.ts';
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
const send = (g: any, clock: any) => g.atlasPress(clock.t, { x: 1, y: 0 });
const cx = (g: any) => g.player.x + .5, cy = (g: any) => g.player.y + .45;
const dist = (g: any) => Math.hypot(g.atlas.stone.x - cx(g), g.atlas.stone.y - cy(g));
function spy(g: any) { const log: any[] = []; const own = g.atlasBlow.bind(g); g.atlasBlow = (e: any, amount: number, now: number, kind: string, ...rest: any[]) => { log.push({ id: e.id, kind, amount, mode: g.atlas.stone.mode }); return own(e, amount, now, kind, ...rest); }; return log; }
// Runs until the stone is home (caught), at most `n` frames; returns the frames it took.
function home(g: any, clock: any, n = 400) { for (let i = 0; i < n; i++) { frame(g, clock); if (g.atlas.stone.mode === 'follow') return i + 1; } return -1; }
// The ms until the coming-home stone is caught (the rule pressStone reads).
const eta = (g: any) => Math.max(0, dist(g) - R.catch) / R.back * 1000;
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
  assert.ok(R.minRecall < R.range && R.turn > 0 && P.before > 0 && P.after > 0 && P.cap * P.per <= .3 + 1e-9);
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
  assert.equal(send(g, clock), 'launch'); let far = 0, frames = 0;
  for (; frames < 400 && g.atlas.stone.mode !== 'follow'; frames++) { frame(g, clock); far = Math.max(far, dist(g)); }
  assert.ok(far >= R.range + .5 && far <= R.range + .6 + 1e-6, `full range (${far.toFixed(2)})`);
  const by = (id: string, mode: string) => log.filter((q) => q.id === id && q.kind === 'roll' && q.mode === mode).length;
  for (const id of ['foe-0', 'foe-1']) { assert.equal(by(id, 'out'), 1, `${id} once out`); assert.equal(by(id, 'back'), 1, `${id} once home`); }
  assert.equal(log.filter((q) => q.id === 'foe-2').length, 0, 'off its line: untouched');
  const t = frames * DT; assert.ok(Math.abs(t - (rollSeconds(R.range) + R.turn)) < .1, `out, turn and home in ${t.toFixed(2)} s`);
  assert.ok(src.length > 0 && src.every((q) => isMeleeSource(q)), 'every roll hit is a melee source');
  idle(g, clock, Math.ceil(P.after / 1000 / DT) + 1); assert.ok(P.after < R.recoverMs); assert.equal(send(g, clock), 'none', 'caught, past the perfect window: the wait (recoverMs) before a plain send'); idle(g, clock, Math.ceil(R.recoverMs / 1000 / DT)); assert.equal(send(g, clock), 'launch');
  // it goes through primaryAttack too (Attack), with no swing and no cadence of the tool's
  idle(g, clock, 400); g.attackAction = 'attack'; try { g.primaryAttack(clock.t, { x: 1, y: 0 }); } finally { g.attackAction = null; } assert.equal(g.atlas.stone.mode, 'out', 'Attack sends it');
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
  assert.ok(log.some((q) => q.kind === 'plain'), 'the moon and its shard: plain blows (no on-hit)');
});

test('control: one stone; an early press recalls it at the minimum distance, a later one at once; a press as it turns or comes home does nothing', () => {
  const { g, clock } = arena({ foes: [] }); const S = g.atlas.stone;
  send(g, clock); frame(g, clock); assert.ok(S.trav < R.minRecall); assert.equal(send(g, clock), 'recall'); assert.equal(S.mode, 'out', 'it rolls on to the minimum');
  while (S.mode === 'out') frame(g, clock); assert.equal(S.mode, 'turn'); assert.ok(Math.abs(S.trav - R.minRecall) < 1e-6, `turned at the minimum (${S.trav})`);
  assert.equal(send(g, clock), 'none', 'turning: nothing'); assert.equal(g.atlas.launches, 1);
  while (S.mode === 'turn') frame(g, clock); assert.equal(S.mode, 'back'); assert.equal(send(g, clock), 'none', 'coming home, far off: nothing'); assert.equal(g.atlas.launches, 1, 'never a second stone');
  home(g, clock); idle(g, clock, 20);
  send(g, clock); idle(g, clock, 18); const d0 = S.trav; assert.ok(d0 > R.minRecall); assert.equal(send(g, clock), 'recall'); assert.equal(S.mode, 'turn', 'past the minimum: it turns at once');
  // recalled, each foe still takes one blow out and one home, and the rings follow the real distance
  const A = arena({ echoes: 2, foes: [[1.8, 0]] }); const log = spy(A.g); send(A.g, A.clock); frame(A.g, A.clock); send(A.g, A.clock); let far = 0, rmax = 0; while (A.g.atlas.stone.mode !== 'follow') { frame(A.g, A.clock); far = Math.max(far, dist(A.g)); rmax = Math.max(rmax, A.g.atlas.rings.r); }
  assert.equal(log.filter((q) => q.kind === 'roll').length, 2, 'once out, once home'); assert.ok(far < R.minRecall + .6 + .05, `recalled short (${far.toFixed(2)})`);
  assert.ok(rmax < ATLAS.rings.max - .2 && Math.abs(rmax - ringRadius(far, R.range)) < .05, `the rings by its real distance (${rmax.toFixed(2)})`);
});

test('cadence: steady tapping sends it at a decent pace, slower than the Iron Fists and faster than the Sky Crash', () => {
  const tap = (every: number, secs = 60) => { const { g, clock } = arena({ foes: [] }); let n = 0; for (let i = 0; i < secs / DT; i++) { if (i % every === 0) { const d = send(g, clock); if (d === 'launch' || d === 'perfect') n++; } frame(g, clock); } return n; };
  const steady = tap(5); // a tap every 100 ms
  assert.ok(steady >= 50 && steady <= 140, `sends a minute, tapping: ${steady}`); assert.ok(steady < 200, 'below the Iron Fists (about 200 presses a minute)'); assert.ok(steady > 52, 'above the Sky Crash (about 52 slams a minute)');
});

test('the perfect catch: a press in the window relaunches at once with +10% a stack (up to +30%); just outside it does not; a late send or rest resets', () => {
  const { g, clock } = arena({ foes: [] }); const S = g.atlas.stone, K = g.atlas;
  const ride = () => { while (!(S.mode === 'back' && eta(g) <= P.before - 25)) frame(g, clock); };
  const catchIt = () => { let n = 0; while (S.mode === 'back' && n++ < 20) frame(g, clock); assert.ok(n <= Math.ceil(P.before / 1000 / DT) + 1, `caught within the window (${n} frames)`); };
  send(g, clock); frame(g, clock); send(g, clock); const p0 = S.power;
  while (!(S.mode === 'back' && eta(g) <= P.before + 60)) frame(g, clock); assert.ok(eta(g) > P.before);
  assert.equal(send(g, clock), 'none', 'just before the window: ignored'); assert.equal(S.mode, 'back', 'and nothing spoiled');
  ride(); assert.equal(send(g, clock), 'perfect'); assert.equal(S.mode, 'back', 'held: it still rolls home through its foes'); assert.equal(send(g, clock), 'none', 'one catch');
  catchIt(); assert.equal(S.mode, 'out', 'relaunched the moment it reached her, no turn, no wait'); assert.equal(perfectStacks(g), 1); assert.ok(Math.abs(S.power - p0 * 1.1) < 1e-6, '+10%');
  assert.ok(K.flashes.some((f: any) => f.kind === 'perfect' && f.life > 0), 'a flash');
  for (const n of [2, 3, 3]) { send(g, clock); ride(); assert.equal(send(g, clock), 'perfect'); catchIt(); assert.equal(perfectStacks(g), n, `stack ${n}`); }
  assert.ok(Math.abs(S.power - p0 * perfectScale(3)) < 1e-6 && Math.abs(perfectScale(3) - 1.3) < 1e-9, 'capped at +30%');
  // after the catch: inside `after` it is still perfect
  send(g, clock); while (S.mode !== 'follow') frame(g, clock); idle(g, clock, Math.floor(P.after / 1000 / DT) - 1); assert.equal(send(g, clock), 'perfect', 'just after the catch'); assert.equal(perfectStacks(g), 3);
  // too late: it came to rest, the stacks are lost, and the next send is a plain one
  send(g, clock); home(g, clock); idle(g, clock, Math.ceil(P.after / 1000 / DT) + 2); assert.equal(perfectStacks(g), 0, 'at rest: lost'); idle(g, clock, 10); assert.equal(send(g, clock), 'launch'); assert.ok(Math.abs(S.power - p0) < 1e-6, 'a plain send: no buff');
  // a mistimed send (after the window, from rest) resets stacks it held
  K.perfect = 2; K.caughtFresh = false; K.rest = 1; S.mode = 'follow'; K.readyAt = 0; assert.equal(send(g, clock), 'launch'); assert.equal(perfectStacks(g), 0, 'a mistimed press resets');
});

test('the moon (one Echo glyph): rolling, it bursts on a foe and throws a meteor shard that pierces two, flies its range and bursts at its end', () => {
  const { g, clock } = arena({ echoes: 1, foes: [[2.5, 0]] }); const log = spy(g); send(g, clock);
  let shard: any = null; for (let i = 0; i < 80 && !shard; i++) { frame(g, clock); shard = g.atlas.shards.find((q: any) => q.on); }
  assert.ok(shard, 'a shard thrown'); assert.equal(g.atlas.moon.on, false, 'the moon is spent'); assert.ok(g.atlas.moon.cool > 0 && g.atlas.moon.cool <= ATLAS.moon.reform);
  assert.ok(g.atlas.flashes.some((f: any) => f.kind === 'moon'), 'its burst'); assert.ok(log.some((q) => q.kind === 'plain'), 'the burst strikes');
  idle(g, clock, Math.ceil(ATLAS.moon.reform / DT) + 2); assert.equal(g.atlas.moon.on, true, 'it reforms');
  // the shard on its own: pierces `pierce` foes on its line, ends at `range` and bursts there
  const B = arena({ echoes: 1, foes: [[2, 0], [2.6, 0], [3.2, 0], [9, 5]] }); const L = spy(B.g); const q = B.g.atlas.shards[0];
  Object.assign(q, { on: true, seq: 1, x: cx(B.g) + 1, y: cy(B.g), dx: 1, dy: 0, left: ATLAS.shard.range, power: 100 }); q.n = 0; q.hits.fill(null);
  let n = 0; while (q.on && n++ < 100) frame(B.g, B.clock);
  const hit = new Set(L.filter((x) => x.kind === 'plain').map((x) => x.id)); assert.equal(hit.size, ATLAS.shard.pierce, `pierced ${[...hit]}`); assert.ok(!hit.has('foe-2') && !hit.has('foe-3'));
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

test('awakened: each launch throws the three rings off in three directions; they never come back and grow again round the stone', () => {
  const { g, clock } = arena({ awake: true, foes: [[3, 0], [2.5, 1.6], [2.5, -1.6]] }); assert.equal(awakenedFor(g.save), 'ring-volley');
  const log = spy(g); send(g, clock); const fly = g.atlas.flying.filter((q: any) => q.on); assert.equal(fly.length, 3);
  const angles = fly.map((q: any) => Math.atan2(q.dy, q.dx)).sort((a: number, b: number) => a - b); assert.ok(Math.abs(angles[0] + ATLAS.volley.spread) < 1e-9 && Math.abs(angles[1]) < 1e-9 && Math.abs(angles[2] - ATLAS.volley.spread) < 1e-9, 'the aim and either side');
  assert.equal(g.atlas.rings.cool, ATLAS.volley.reform, 'the stone is bare'); const d0 = fly.map((q: any) => Math.hypot(q.x - cx(g), q.y - cy(g)));
  idle(g, clock, 10); fly.forEach((q: any, i: number) => { if (q.on) assert.ok(Math.hypot(q.x - cx(g), q.y - cy(g)) > d0[i], 'flying away, never back'); });
  idle(g, clock, 60); assert.equal(g.atlas.flying.filter((q: any) => q.on).length, 0, 'gone'); assert.equal(g.atlas.rings.cool, 0, 'grown back');
  assert.ok(new Set(log.filter((q) => q.kind === 'ring').map((q) => q.id)).size >= 2, 'the volley strikes on its lines');
  assert.equal(send(g, clock), 'launch'); assert.equal(g.atlas.flying.filter((q: any) => q.on).length, 3, 'the next launch: a new volley');
});

test('Titan\'s Hunger: hits fill it (at most a roll\'s share each roll); full, a held Attack consumes the stone: the nuke, the rings at her target, a meteor rain, and it all comes back', () => {
  const { g, clock } = arena({ art: true, echoes: 2, foes: [[2, 0], [2.6, .5], [2.3, -.5]] }); assert.equal(artFor(g.save), 'titans-hunger');
  let last = 0; for (let k = 0; k < 3; k++) { send(g, clock); home(g, clock); idle(g, clock, 20); assert.ok(g.atlas.hunger - last <= ATLAS.hunger.perRoll * 2 + 1e-9 && g.atlas.hunger > last, `roll ${k}: +${(g.atlas.hunger - last).toFixed(2)}`); last = g.atlas.hunger; }
  while (!hungerFull(g)) { send(g, clock); home(g, clock); idle(g, clock, 12); } assert.ok(g.weaponArts.armed, 'full: armed'); assert.match(hungerLabel(g) || '', /HOLD ATTACK/);
  assert.equal(send(g, clock), 'launch', 'a tap is still a send (no clash)'); assert.equal(g.atlas.consume.on, false); home(g, clock); idle(g, clock, 12);
  const log = spy(g); let shook = 0; const ownShake = g.atlasShake.bind(g); g.atlasShake = (n: number) => { shook++; return ownShake(n); };
  for (let i = 0; i < 15 && !g.atlas.consume.on; i++) frame(g, clock, true);
  assert.equal(g.atlas.consume.on, true, 'held past the grace: consumed'); assert.equal(g.atlas.stone.mode, 'gone'); assert.equal(g.atlas.hunger, 0); assert.equal(g.weaponArts.armed, false);
  idle(g, clock, Math.ceil(ATLAS.hunger.windup / DT) + 1); assert.ok(log.filter((q) => q.kind === 'nuke').length === 3, 'the nuke round her'); assert.equal(shook, 1);
  assert.equal(g.atlas.flying.filter((q: any) => q.on && q.hunger).length, 3, 'three rings at her target');
  let meteors = 0; for (let i = 0; i < 80 && g.atlas.consume.on; i++) { frame(g, clock); meteors = Math.max(meteors, liveAtlas(g).meteors); }
  assert.ok(meteors > 1 && meteors <= ATLAS.pools.meteors, 'a rain of meteors'); assert.equal(log.filter((q) => q.kind === 'plain' && q.mode === 'gone').length >= ATLAS.hunger.meteors.count, true, 'every meteor lands on her foes');
  assert.ok(log.some((q) => q.kind === 'ring' && q.id === 'foe-0'), 'the rings struck her target');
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
  const caught = () => { const A = arena({ echoes: 2, foes: [[2.5, 0], [4, .5]] }); const S = A.g.atlas.stone; send(A.g, A.clock); while (!(S.mode === 'back' && eta(A.g) <= P.before - 25)) frame(A.g, A.clock); assert.equal(send(A.g, A.clock), 'perfect'); idle(A.g, A.clock, 2); return A; };
  { const A = caught(); assert.ok(A.g.atlas.queue.on && A.g.atlas.stone.mode === 'back', 'mid-catch: the held relaunch is saved'); resume(A); }
  { const A = caught(); idle(A.g, A.clock, 9); assert.equal(A.g.atlas.stone.mode, 'out'); assert.equal(perfectStacks(A.g), 1, 'mid-roll with a perfect stack'); resume(A); }
  { const A = arena({ art: true, foes: [[2.5, 0], [3.5, .5]] }); A.g.atlas.hunger = ATLAS.hunger.need; for (let i = 0; i < 15 && !A.g.atlas.consume.on; i++) frame(A.g, A.clock, true); assert.ok(A.g.atlas.consume.on); idle(A.g, A.clock, 24); assert.ok(A.g.atlas.consume.nuked && A.g.atlas.consume.fired > 0); resume(A); }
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
  const f = rec.finds[3], map: any = { width: 32, tiles: TILES(), objects: [], entry: { x: 16, y: 16 } };
  assert.equal(layAtlasFinds(map, s, 3, f.rx, f.ry, false), 0, 'ground seen before: never laid'); assert.equal(layAtlasFinds(map, s, 3, f.rx, f.ry, true), 1); const o = map.objects[0];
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
  const D = atlasStdDraw(g, r.ctx, 40, clock.t); assert.ok(D && Number.isFinite(D.y)); D.fn(); assert.equal(r.calls.nan, 0); assert.ok(r.calls.arc > 10);
  const q = recorder(); drawAtlasStoneStd(q.ctx, 50, 50, 20, 1.3, 0, 1, 1, .5, true); drawTitanPlinth(q.ctx, { x: 3, y: 4, state: 'closed' }, 40, 1000); drawTitanPlinth(q.ctx, { x: 3, y: 4, state: 'opened' }, 40, 1000); assert.equal(q.calls.nan, 0);
  // Close View: the floor capture takes every lifted record
  const took: string[] = []; const floor = { captureActor: (v: any) => { took.push(v.pres.kind); return true; } }; const c = recorder(); drawAtlasEffects(c.ctx, g, (p: any) => [p.x * 40, p.y * 40], 40, 1.5, floor);
  assert.ok(took.some((k) => /^atlasStone[0-3]$/.test(k)) && took.includes('atlasRing'), `lifted: ${took}`);
  for (const [k, n] of Object.entries(ATLAS_TRIANGLES)) { assert.ok(n > 0 && n <= 256, `${k}: ${n} triangles`); assert.ok(CLOSE_VIEW_EFFECT_MODELS[k], `${k} registered`); }
  // reduced motion: the same calls with no pulsing; the stone still rolls (mechanics unchanged)
  g.presentation = { reduceMotion: true, safeMode: true }; const z = recorder(); drawAtlasEffects(z.ctx, g, (p: any) => [p.x * 40, p.y * 40], 40, 9); assert.equal(z.calls.nan, 0);
  let shook = 0; const keep = g.spinoShake; g.atlasShake(clock.t); shook = g.spinoShake === keep ? 0 : 1; assert.equal(shook, 0, 'no shake under reduced motion');
  assert.match(readFileSync('src/renderer.ts', 'utf8'), /atlasStdDraw\(/); assert.match(readFileSync('src/combat-visuals.ts', 'utf8'), /drawAtlasEffects\(/);
});
